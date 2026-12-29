import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { referralChargeAmounts, referralRefundAmounts } from "@/lib/referral-credit-amounts";

type Tx = Prisma.TransactionClient;
export type ReferralSource = { kind: "visit" | "recurring"; id: string };
export const referralCreditsEnabled = () => process.env.REFERRAL_CREDITS === "1" && process.env.STRIPE_TEST_PAYMENTS === "1";
export const validReferralCode = (code: string) => /^[A-Za-z0-9_-]{32}$/.test(code);
function enabled() { if (!referralCreditsEnabled()) throw new HoaWorkflowError("Neighbor credits are unavailable.", 404); }
function rewardCents() {
  const value = process.env.REFERRAL_CREDIT_CENTS ?? "1500";
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1 || Number(value) > 100000) throw new HoaWorkflowError("Neighbor credits require configuration review.", 503);
  return Number(value);
}
// Every reservation/refund/void uses the same wallet lock. No foreign visit or
// payment locks are acquired after it, preventing a referrer/referee lock cycle.
export async function lockReferralWallet(tx: Tx, payerUserId: string) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`referral-wallet:${payerUserId}`}, 0))::text`;
}
async function activeHome(tx: Tx, userId: string, communityId: string) {
  return tx.communityMembership.findFirst({ where: { userId, communityId, status: "active", unitId: { not: null }, user: { isVerified: true, role: "homeowner" }, unit: { occupancyStatus: "occupied" } } });
}
/** One link per resident and service, shared by invites (#120) and credits (#55). */
export async function neighborLink(tx: Tx, owner: { userId: string; unitId: string; requestId: string; communityId: string }) {
  const link = await tx.neighborReferralLink.upsert({ where: { requestId_referrerUserId: { requestId: owner.requestId, referrerUserId: owner.userId } }, create: { code: randomBytes(24).toString("base64url"), requestId: owner.requestId, communityId: owner.communityId, referrerUserId: owner.userId, referrerUnitId: owner.unitId }, update: {} });
  if (link.referrerUnitId !== owner.unitId) throw new HoaWorkflowError("Your original referral home changed. Contact your community manager.", 409);
  return link;
}
export async function createNeighborReferralLink(userId: string, requestId: string) {
  enabled();
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "HoaServiceRequest" WHERE "id"=${requestId} FOR SHARE`;
    const request = await tx.hoaServiceRequest.findUnique({ where: { id: requestId }, include: { publicShare: true, community: { include: { publicShare: true } } } });
    if (!request || request.kind !== "optional_group" || request.status !== "collecting_interest" || request.participantsLockedAt || (request.enrollmentClosesAt && request.enrollmentClosesAt <= new Date()) || !request.publicShare?.enabled || !request.community.publicShare || request.community.status !== "active") throw new HoaWorkflowError("This service is not open for referrals.", 409);
    const home = await activeHome(tx, userId, request.communityId);
    if (!home?.unitId) throw new HoaWorkflowError("An active community home is required.", 403);
    const link = await neighborLink(tx, { userId, unitId: home.unitId, requestId, communityId: request.communityId });
    return { path: `/c/${request.community.publicShare.token}/r/${request.publicShare.token}?ref=${link.code}`, rewardCents: rewardCents() };
  });
}
/** Called inside the actual successful join transaction. Referral data never grants access. */
export async function attributeNeighborReferral(tx: Tx, userId: string, requestId: string, code?: string | null) {
  if (!referralCreditsEnabled() || !code || !validReferralCode(code)) return;
  const link = await tx.neighborReferralLink.findUnique({ where: { code } });
  if (!link || link.requestId !== requestId || link.referrerUserId === userId) return;
  const [home, referrer] = await Promise.all([activeHome(tx, userId, link.communityId), activeHome(tx, link.referrerUserId, link.communityId)]);
  if (!home?.unitId || !referrer?.unitId || referrer.unitId !== link.referrerUnitId || home.unitId === referrer.unitId) return;
  await tx.$queryRaw`SELECT "id" FROM "CommunityUnit" WHERE "id"=${home.unitId} FOR NO KEY UPDATE`;
  const participation = await tx.hoaRequestParticipation.findFirst({ where: { requestId, userId, unitId: home.unitId, response: "joined" } });
  if (!participation || await tx.referralHouseholdPayment.findUnique({ where: { unitId: home.unitId } })) return;
  // Old paid households cannot become "new" simply because credits were enabled later.
  if (await tx.stripeTestPayment.findFirst({ where: { unitId: home.unitId, status: { in: ["succeeded", "partially_refunded", "refunded", "disputed"] } } }) || await tx.recurringCharge.findFirst({ where: { unitId: home.unitId, paidAt: { not: null } } })) return;
  await tx.referralCredit.upsert({ where: { referredUnitId: home.unitId }, create: { id: randomUUID(), linkCode: code, requestId, communityId: link.communityId, referrerUserId: link.referrerUserId, referrerUnitId: referrer.unitId, referredUserId: userId, referredUnitId: home.unitId, amountCents: rewardCents() }, update: {} });
}
function available(credit: { amountCents: number; status: string; allocations: { amountCents: number; restoredCents: number; application: { status: string } }[] }) {
  if (credit.status === "void" || credit.status === "pending") return 0;
  return Math.max(0, credit.amountCents - credit.allocations.reduce((sum, a) => sum + (a.application.status === "released" ? 0 : a.amountCents - a.restoredCents), 0));
}
/** Payment caller already owns its source lock and supplies its immutable gross/payer snapshot. */
/** maxCreditCents: the Bundleen fee on this charge; credit never covers the provider's price (#137). */
export async function reserveReferralCredit(tx: Tx, source: ReferralSource, payerUserId: string, communityId: string, grossCents: number, maxCreditCents: number) {
  if (!referralCreditsEnabled()) return null;
  await lockReferralWallet(tx, payerUserId);
  const existing = await tx.referralCreditApplication.findUnique({ where: { sourceKind_sourceId: { sourceKind: source.kind, sourceId: source.id } } });
  if (existing) {
    if (existing.payerUserId !== payerUserId || existing.communityId !== communityId || existing.grossCents !== grossCents || existing.status === "released") throw new HoaWorkflowError("Referral payment identity requires review.", 409);
    return existing;
  }
  const credits = await tx.referralCredit.findMany({ where: { referrerUserId: payerUserId, communityId, status: { in: ["earned", "applied"] } }, include: { allocations: { include: { application: { select: { status: true } } } } }, orderBy: [{ earnedAt: "asc" }, { id: "asc" }] });
  const split = referralChargeAmounts(grossCents, credits.reduce((sum, credit) => sum + available(credit), 0), maxCreditCents);
  if (!split.creditCents) return null;
  const application = await tx.referralCreditApplication.create({ data: { id: randomUUID(), sourceKind: source.kind, sourceId: source.id, payerUserId, communityId, ...split } });
  let remaining = split.creditCents;
  for (const credit of credits) {
    const amountCents = Math.min(remaining, available(credit));
    if (amountCents) await tx.referralCreditAllocation.create({ data: { applicationId: application.id, creditId: credit.id, amountCents } });
    remaining -= amountCents;
    if (!remaining) break;
  }
  return application;
}
async function settleReferralCredit(tx: Tx, source: ReferralSource) {
  const application = await tx.referralCreditApplication.findUnique({ where: { sourceKind_sourceId: { sourceKind: source.kind, sourceId: source.id } } });
  if (!application) return;
  await lockReferralWallet(tx, application.payerUserId);
  const current = await tx.referralCreditApplication.findUniqueOrThrow({ where: { id: application.id } });
  if (current.status === "settled") return;
  if (current.status !== "reserved") throw new HoaWorkflowError("Referral settlement requires review.", 409);
  await tx.referralCreditApplication.update({ where: { id: current.id }, data: { status: "settled", settledAt: new Date() } });
  const credits = await tx.referralCredit.findMany({ where: { allocations: { some: { applicationId: current.id } }, status: { not: "void" } }, include: { allocations: { include: { application: { select: { status: true } } } } } });
  for (const credit of credits) if (available(credit) === 0) await tx.referralCredit.update({ where: { id: credit.id }, data: { status: "applied" } });
}
/** Restore only the valid credit portion; voided rewards never become spendable again. */
async function restoreReferralCredit(tx: Tx, source: ReferralSource, refundedGrossCents: number) {
  const application = await tx.referralCreditApplication.findUnique({ where: { sourceKind_sourceId: { sourceKind: source.kind, sourceId: source.id } } });
  if (!application) return;
  await lockReferralWallet(tx, application.payerUserId);
  const current = await tx.referralCreditApplication.findUniqueOrThrow({ where: { id: application.id }, include: { allocations: { orderBy: { creditId: "asc" }, include: { credit: true } } } });
  if (current.status !== "settled" || refundedGrossCents < current.refundedGrossCents) throw new HoaWorkflowError("Referral refund balance requires review.", 409);
  const split = referralRefundAmounts(current.grossCents, current.creditCents, refundedGrossCents);
  let remaining = split.restoredCreditCents;
  for (const allocation of current.allocations) {
    const restoredCents = Math.min(remaining, allocation.amountCents);
    if (restoredCents < allocation.restoredCents) throw new HoaWorkflowError("Referral refund allocation requires review.", 409);
    await tx.referralCreditAllocation.update({ where: { applicationId_creditId: { applicationId: current.id, creditId: allocation.creditId } }, data: { restoredCents } });
    if (restoredCents && allocation.credit.status !== "void") await tx.referralCredit.update({ where: { id: allocation.creditId }, data: { status: "earned" } });
    remaining -= restoredCents;
  }
  await tx.referralCreditApplication.update({ where: { id: current.id }, data: { refundedGrossCents, ...split } });
}
/** Verified first paid service only; caller's payment transition and this ledger share a transaction. */
async function earnNeighborReferral(tx: Tx, source: ReferralSource, unitId: string, communityId: string, payerUserId: string) {
  if (!referralCreditsEnabled()) return;
  await tx.$queryRaw`SELECT "id" FROM "CommunityUnit" WHERE "id"=${unitId} FOR NO KEY UPDATE`;
  const first = await tx.referralHouseholdPayment.upsert({ where: { unitId }, create: { unitId, communityId, payerUserId, sourceKind: source.kind, sourceId: source.id }, update: {} });
  if (first.sourceKind !== source.kind || first.sourceId !== source.id) return;
  const credit = await tx.referralCredit.findUnique({ where: { referredUnitId: unitId } });
  if (!credit || credit.status !== "pending" || credit.communityId !== communityId || credit.referredUserId !== payerUserId) return;
  await lockReferralWallet(tx, credit.referrerUserId);
  await tx.referralCredit.update({ where: { id: credit.id }, data: { status: "earned", sourceKind: source.kind, sourceId: source.id, earnedAt: new Date() } });
}
/** Any successful refund of the qualifying payment voids the reward. Already
 * consumed credit is retained as platform expense, never a resident debit. */
async function voidNeighborReferral(tx: Tx, source: ReferralSource) {
  const credits = await tx.referralCredit.findMany({ where: { sourceKind: source.kind, sourceId: source.id, status: { not: "void" } }, orderBy: { referrerUserId: "asc" } });
  for (const credit of credits) {
    await lockReferralWallet(tx, credit.referrerUserId);
    await tx.referralCredit.update({ where: { id: credit.id }, data: { status: "void", voidedAt: new Date() } });
  }
}
export async function getNeighborCreditSummary(userId: string) {
  enabled();
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true, isVerified: true } });
  if (!user?.isVerified || user.role !== "homeowner") throw new HoaWorkflowError("Verified resident access is required.", 403);
  const credits = await db.referralCredit.findMany({ where: { referrerUserId: userId }, include: { allocations: { include: { application: { select: { status: true } } } } } });
  return { availableCents: credits.reduce((sum,c)=>sum+available(c),0), earnedCents: credits.filter(c=>c.earnedAt&&c.status!=="void").reduce((sum,c)=>sum+c.amountCents,0), neighbors: credits.filter(c=>c.earnedAt&&c.status!=="void").length, pendingNeighbors: credits.filter(c=>c.status==="pending").length, rewardCents: rewardCents() };
}

async function paymentEvidence(tx: Tx, source: ReferralSource) {
  if (source.kind === "visit") {
    const payment = await tx.stripeTestPayment.findUnique({ where: { visitId: source.id }, include: { visit: true } });
    if (!payment || payment.visit.status !== "completed" || !payment.visit.completedAt || payment.visit.redoOfVisitId) throw new HoaWorkflowError("Referral payment evidence is unavailable.",409);
    return { payerUserId: payment.residentUserId, unitId: payment.unitId, communityId: payment.communityId, hold:payment.reconciliationHoldReason,status: payment.status, refunded: payment.amountRefundedCents };
  }
  const payment = await tx.recurringCharge.findUnique({ where: { id: source.id } });
  if (!payment || !payment.paidAt) throw new HoaWorkflowError("Referral payment evidence is unavailable.",409);
  return { payerUserId: payment.payerUserId, unitId: payment.unitId, communityId: payment.communityId, hold:payment.reconciliationHoldReason,status: payment.status, refunded: payment.refundedCents };
}
async function lockSourceWallets(tx: Tx, source: ReferralSource, payerUserId: string, unitId: string) {
  await tx.$queryRaw`SELECT "id" FROM "CommunityUnit" WHERE "id"=${unitId} FOR NO KEY UPDATE`;
  const credit = await tx.referralCredit.findUnique({where:{referredUnitId:unitId}});
  const earned = await tx.referralCredit.findMany({where:{sourceKind:source.kind,sourceId:source.id},select:{referrerUserId:true}});
  const owners = [...new Set([payerUserId,...(credit?[credit.referrerUserId]:[]),...earned.map(c=>c.referrerUserId)])].sort();
  for(const owner of owners) await lockReferralWallet(tx,owner);
}
/** Sole payment-success entry point: lock all affected wallets before updating any. */
export async function recordReferralPaymentSuccess(tx: Tx, source: ReferralSource) {
  if (!referralCreditsEnabled() && !await tx.referralCreditApplication.findUnique({where:{sourceKind_sourceId:{sourceKind:source.kind,sourceId:source.id}}})) return;
  const evidence = await paymentEvidence(tx,source);
  if (evidence.status !== "succeeded" || evidence.refunded !== 0) return;
  await lockSourceWallets(tx,source,evidence.payerUserId,evidence.unitId);
  await settleReferralCredit(tx,source);
  if(evidence.hold)await voidNeighborReferral(tx,source);
  else await earnNeighborReferral(tx,source,evidence.unitId,evidence.communityId,evidence.payerUserId);
}
/** Refund entry point never creates resident debt or restores a voided reward. */
export async function recordReferralPaymentRefund(tx: Tx, source: ReferralSource) {
  const evidence = await paymentEvidence(tx,source);
  if (evidence.refunded <= 0) return;
  await lockSourceWallets(tx,source,evidence.payerUserId,evidence.unitId);
  await restoreReferralCredit(tx,source,evidence.refunded);
  await voidNeighborReferral(tx,source);
}
/** Unknown processor refunds/disputes invalidate the source reward conservatively.
 * This does not invent a resident refund or change provider/HOA accounting. */
export async function recordReferralSourceReview(tx:Tx,source:ReferralSource){
 const evidence=await paymentEvidence(tx,source);
 if(!evidence.hold)return;
 await lockSourceWallets(tx,source,evidence.payerUserId,evidence.unitId);
 await voidNeighborReferral(tx,source);
}
