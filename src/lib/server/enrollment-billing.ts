import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { requireStripeRecordMode } from "@/lib/server/stripe-provenance";
import { customerField } from "@/lib/server/stripe-provenance";
import { requireSandboxStripeStorage } from "@/lib/server/stripe-storage-guard";
import { captureTierUnlocks } from "@/lib/server/product-analytics-tiers";
import { captureJoinedProductEvent } from "@/lib/server/product-analytics-enrollment";
import "server-only";
import { stripeLivemode, isStripeSecretKeyForMode } from "@/lib/server/stripe-mode";
import { createHash } from "node:crypto";
import Stripe from "stripe";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { captureProductEvent } from "@/lib/server/product-analytics";
import { notifyPriceLadderUnlock } from "@/lib/server/price-ladder";
export type EnrollmentAuthorization = (tx: Prisma.TransactionClient) => Promise<void>;
import { chargeFeeConfig, enrollmentTermsVersion } from "@/lib/server/charge-fee-config";
import { maximumWithPerChargeFees } from "@/lib/fee-on-top-amounts";
function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!stripeFeatureEnabled("PAYMENTS") || !isStripeSecretKeyForMode(key)) throw new HoaWorkflowError("Enrollment is unavailable.", 503);
  return new Stripe(key, { timeout: 8000, maxNetworkRetries: 0 });
}
async function snapshot(tx: Prisma.TransactionClient, payerId: string, requestId: string, requireOpen = true) {
  const request = await tx.hoaServiceRequest.findUnique({ where: { id: requestId }, include: { community: true, priceCommitment: true } });
  if (request) requireStripeRecordMode(request);
  const membership = request ? await tx.communityMembership.findFirst({ where: { userId: payerId, communityId: request.communityId, status: "active" } }) : null;
  const payer = await tx.user.findUnique({ where: { id: payerId }, select: { role: true, stripeTestCustomerId: true, stripeLiveCustomerId: true } });
  if (!request || request.community.type !== "hoa" || request.community.status !== "active" || request.kind !== "optional_group" ||
      !membership?.unitId || payer?.role !== "homeowner") throw new HoaWorkflowError("Enrollment not found.", 404);
  const commitment = request.priceCommitment;
  if (!commitment?.acceptedAt || request.poolTemplate || (requireOpen && (request.status !== "collecting_interest" || request.participantsLockedAt ||
      (request.enrollmentClosesAt && request.enrollmentClosesAt <= new Date())))) throw new HoaWorkflowError("This service is not open for capped enrollment.", 409);
  if (commitment.guaranteedPerHomeCents < request.totalOccurrences * 50) throw new HoaWorkflowError("This service needs billing review before card enrollment.", 409);
  // v2 (#137): the resident accepts the provider maximum plus the fee rule in force.
  const feeConfig = chargeFeeConfig();
  const termsVersion = enrollmentTermsVersion(feeConfig);
  const immutableTerms = [...(stripeLivemode() ? ["live"] : []), termsVersion, requestId, payerId, membership.id, membership.unitId, commitment.id, commitment.providerUserId,
    commitment.scope, request.category, request.description, request.recurrenceIntervalDays, request.totalOccurrences, request.startDate?.toISOString(), request.requiresAfterPhoto];
  return { request, membership, payer, commitment, immutableTerms, termsVersion, feeConfig };
}
async function lockSnapshot(tx: Prisma.TransactionClient, payerId: string, requestId: string, requireOpen = true) {
  await tx.$queryRaw`SELECT "id" FROM "HoaServiceRequest" WHERE "id"=${requestId} FOR UPDATE`;
  const initial = await snapshot(tx, payerId, requestId, requireOpen);
  await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id"=${payerId} FOR SHARE`;
  await tx.$queryRaw`SELECT "id" FROM "Community" WHERE "id"=${initial.request.communityId} FOR SHARE`;
  await tx.$queryRaw`SELECT "id" FROM "CommunityMembership" WHERE "id"=${initial.membership.id} FOR SHARE`;
  const live = await snapshot(tx, payerId, requestId, requireOpen);
  if (live.membership.id !== initial.membership.id || live.membership.unitId !== initial.membership.unitId) throw new HoaWorkflowError("Your home changed. Review enrollment again.", 409);
  return live;
}
function token(terms: unknown[], maximumCents: number) { return createHash("sha256").update(JSON.stringify([...terms, "usd", maximumCents])).digest("hex"); }
/** Card references are opaque; prior consent never authorizes this new request. */
async function reusableCards(payerId: string, customerId: string | null) {
  if (!customerId) return [];
  const [enrollment, exact] = await Promise.all([
    db.enrollmentBillingCard.findMany({ where: { stripeMode: stripeLivemode() ? "live" : "test", customerId, consent: { payerUserId: payerId } }, orderBy: { verifiedAt: "desc" }, take: 10 }),
    db.stripeTestCard.findMany({ where: { stripeMode: stripeLivemode() ? "live" : "test", customerId, payerUserId: payerId }, orderBy: { verifiedAt: "desc" }, take: 10 }),
  ]);
  const seen = new Set<string>();
  return [...enrollment, ...exact].filter(card => { if (seen.has(card.paymentMethodId)) return false; seen.add(card.paymentMethodId); return true; }).map(card => ({
    ...card, reference: createHash("sha256").update(`saved-card:${card.setupIntentId}`).digest("hex"),
  }));
}
export async function getEnrollmentBillingOffer(payerId: string, requestId: string) {
  requireSandboxStripeStorage();
  if (!stripeFeatureEnabled("PAYMENTS")) throw new HoaWorkflowError("Enrollment is unavailable.", 503);
  const s = await snapshot(db, payerId, requestId);
  const cards = await reusableCards(payerId, s.payer[customerField()]);
  return { savedCards: cards.map(({ reference, brand, last4 }) => ({ reference, brand, last4 })), title: s.request.title, scope: s.commitment.scope, maximumCents: s.commitment.guaranteedPerHomeCents, maximumTotalCents: maximumWithPerChargeFees(s.commitment.guaranteedPerHomeCents, s.request.totalOccurrences, s.feeConfig), feeBps: s.feeConfig.feeBps, feeMinCents: s.feeConfig.feeMinCents, currency: "usd",
    totalOccurrences: s.request.totalOccurrences, recurrenceLabel: s.request.recurrenceLabel, termsToken: token(s.immutableTerms, s.commitment.guaranteedPerHomeCents) };
}
export async function startEnrollmentBilling(payerId: string, requestId: string, consentId: string, termsToken: string, savedCardReference?: string, authorize?: EnrollmentAuthorization) {
  requireSandboxStripeStorage();
  const stripe = stripeClient();
  const started = await db.$transaction(async tx => {
    const s = await lockSnapshot(tx, payerId, requestId);
    await authorize?.(tx);
    const existing = await tx.enrollmentBillingConsent.findUnique({ where: { id: consentId } });
    if (existing) requireStripeRecordMode(existing);
    if (existing) {
      if (existing.requestId !== requestId || existing.payerUserId !== payerId || existing.unitId !== s.membership.unitId || existing.revokedAt ||
          existing.termsToken !== termsToken || token(s.immutableTerms, existing.maximumCents) !== termsToken) throw new HoaWorkflowError("Enrollment consent changed. Start again.", 409);
      return { consent: existing, created: false, communityId: s.request.communityId };
    }
    if (token(s.immutableTerms, s.commitment.guaranteedPerHomeCents) !== termsToken) throw new HoaWorkflowError("Review the current maximum price before accepting.", 409);
    if (!s.request.stripeTestEnrollmentRequired) {
      if (await tx.hoaRequestParticipation.count({ where: { requestId } })) throw new HoaWorkflowError("This existing request needs manager billing review before card enrollment.", 409);
      await tx.hoaServiceRequest.update({ where: { id: requestId }, data: { stripeTestEnrollmentRequired: true } });
    }
    const createdConsent = await tx.enrollmentBillingConsent.create({ data: { id: consentId, requestId, payerUserId: payerId, unitId: s.membership.unitId!, membershipId: s.membership.id,
      commitmentId: s.commitment.id, providerUserId: s.commitment.providerUserId, maximumCents: s.commitment.guaranteedPerHomeCents,
      currency: "usd", termsVersion: s.termsVersion, termsToken } });
    return { consent: createdConsent, created: true, communityId: s.request.communityId };
  });
    if (started) requireStripeRecordMode(started.consent);
  const consent = started.consent;
  if (started.created && consent.id === consentId && consent.payerUserId === payerId && consent.requestId === requestId) await captureProductEvent({userId:payerId,event:"join_started",eventId:`enrollment:${consent.id}`,occurredAt:consent.acceptedAt,properties:{requestId,communityId:started.communityId,role:"homeowner"}});
  let payer = await db.user.findUniqueOrThrow({ where: { id: payerId }, select: { stripeTestCustomerId: true, stripeLiveCustomerId: true } });
  if (!payer[customerField()]) {
    const customer = await stripe.customers.create({}, { idempotencyKey: `bundleen-${stripeLivemode() ? "live" : "test"}-customer:${createHash("sha256").update(JSON.stringify([payerId])).digest("hex")}` });
    if (customer.livemode !== stripeLivemode()) throw new HoaWorkflowError("Customer setup failed.", 503);
    await db.user.updateMany({ where: { id: payerId, [customerField()]: null }, data: { [customerField()]: customer.id } });
    payer = await db.user.findUniqueOrThrow({ where: { id: payerId }, select: { stripeTestCustomerId: true, stripeLiveCustomerId: true } });
  }
  const customerId = payer[customerField()];
  if (!customerId) throw new HoaWorkflowError("Customer setup failed.", 503);
  let savedMethodId: string | undefined;
  if (savedCardReference) {
    const source = (await reusableCards(payerId, payer[customerField()])).find(card => card.reference === savedCardReference);
    if (!source) throw new HoaWorkflowError("That saved card is unavailable. Choose another card.", 409);
    const method = await stripe.paymentMethods.retrieve(source.paymentMethodId);
    if (method.id !== source.paymentMethodId || method.livemode !== stripeLivemode() || method.type !== "card" || !method.card || method.customer !== payer[customerField()]) throw new HoaWorkflowError("That saved card is no longer available. Choose another card.", 409);
    savedMethodId = method.id;
  }
  const setup = await stripe.setupIntents.create({ customer: customerId, usage: "off_session", allowed_payment_method_types: ["card"], ...(savedMethodId ? { payment_method: savedMethodId } : {}),
    metadata: { bundleenEnrollmentConsentId: consent.id, bundleenTermsToken: consent.termsToken } }, { idempotencyKey: `enrollment_setup_${consent.id}` });
  if (setup.livemode !== stripeLivemode() || setup.customer !== payer[customerField()] || !setup.client_secret ||
      (savedMethodId && (typeof setup.payment_method === "string" ? setup.payment_method : setup.payment_method?.id) !== savedMethodId)) throw new HoaWorkflowError("Card setup failed.", 503);
  const current = await snapshot(db, payerId, requestId);
  const liveConsent = await db.enrollmentBillingConsent.findUniqueOrThrow({ where: { id: consent.id } });
    if (liveConsent) requireStripeRecordMode(liveConsent);
  if (liveConsent.revokedAt || current.payer[customerField()] !== setup.customer || token(current.immutableTerms, consent.maximumCents) !== consent.termsToken) throw new HoaWorkflowError("Enrollment changed. Start again.", 409);
  if (authorize) await db.$transaction(async tx => {
    const locked = await lockSnapshot(tx, payerId, requestId);
    await authorize(tx);
    await tx.$queryRaw`SELECT "id" FROM "EnrollmentBillingConsent" WHERE "id"=${consent.id} FOR SHARE`;
    const currentConsent = await tx.enrollmentBillingConsent.findUniqueOrThrow({ where: { id: consent.id } });
    if (currentConsent) requireStripeRecordMode(currentConsent);
    if (currentConsent.revokedAt || currentConsent.requestId !== requestId || currentConsent.payerUserId !== payerId ||
        currentConsent.membershipId !== locked.membership.id || currentConsent.unitId !== locked.membership.unitId ||
        currentConsent.termsToken !== consent.termsToken || token(locked.immutableTerms, currentConsent.maximumCents) !== currentConsent.termsToken ||
        locked.payer[customerField()] !== setup.customer) throw new HoaWorkflowError("Enrollment changed. Start again.", 409);
  });
  return { clientSecret: setup.client_secret, ...(savedMethodId ? { usingSavedCard: true } : {}) };
}
export async function confirmEnrollmentBilling(payerId: string, requestId: string, consentId: string, setupIntentId: string, authorize?: EnrollmentAuthorization, afterFirstJoin?: EnrollmentAuthorization) {
  requireSandboxStripeStorage();
  const stripe = stripeClient();
  const prepared = await db.enrollmentBillingConsent.findUnique({ where: { id: consentId } });
    if (prepared) requireStripeRecordMode(prepared);
  if (!prepared || prepared.requestId !== requestId || prepared.payerUserId !== payerId || prepared.revokedAt) throw new HoaWorkflowError("Enrollment not found.", 404);
  const setup = await stripe.setupIntents.retrieve(setupIntentId, { expand: ["payment_method"] });
  const card = setup.payment_method;
  if (setup.livemode !== stripeLivemode() || setup.status !== "succeeded" || setup.metadata?.bundleenEnrollmentConsentId !== consentId || setup.metadata.bundleenTermsToken !== prepared.termsToken ||
      !card || typeof card === "string" || card.livemode !== stripeLivemode() || !card.card || setup.customer !== card.customer) throw new HoaWorkflowError("A verified card is required.", 409);
  const saved = await db.$transaction(async tx => {
    const s = await lockSnapshot(tx, payerId, requestId, false);
    await authorize?.(tx);
    await tx.$queryRaw`SELECT "id" FROM "EnrollmentBillingConsent" WHERE "id"=${consentId} FOR UPDATE`;
    const consent = await tx.enrollmentBillingConsent.findUniqueOrThrow({ where: { id: consentId }, include: { card: true } });
    if (consent) requireStripeRecordMode(consent);
    if (!s.request.stripeTestEnrollmentRequired || consent.revokedAt || consent.membershipId !== s.membership.id || consent.unitId !== s.membership.unitId ||
        consent.providerUserId !== s.commitment.providerUserId || token(s.immutableTerms, consent.maximumCents) !== consent.termsToken ||
        s.commitment.guaranteedPerHomeCents > consent.maximumCents || s.payer[customerField()] !== setup.customer) throw new HoaWorkflowError("Enrollment or card ownership changed. Start again.", 409);
    const existing = await tx.hoaRequestParticipation.findFirst({ where: { requestId, unitId: consent.unitId } });
    if (existing?.response === "joined") {
      if (existing.userId === payerId && existing.enrollmentConsentId === consentId && consent.card?.setupIntentId === setupIntentId) return;
      throw new HoaWorkflowError("This home is already enrolled.", 409);
    }
    if (s.request.status !== "collecting_interest" || s.request.participantsLockedAt ||
        (s.request.enrollmentClosesAt && s.request.enrollmentClosesAt <= new Date())) throw new HoaWorkflowError("Sign-ups for this request have closed or locked.", 409);
    if (s.request.maxHomes != null && await tx.hoaRequestParticipation.count({ where: { requestId, response: "joined" } }) >= s.request.maxHomes) throw new HoaWorkflowError("This service has reached its maximum number of homes.", 409);
    if (consent.card && consent.card.setupIntentId !== setupIntentId) throw new HoaWorkflowError("A different card is already bound to this consent.", 409);
    const createdCard = !consent.card ? await tx.enrollmentBillingCard.create({ data: { consentId, customerId: card.customer as string, paymentMethodId: card.id, setupIntentId, brand: card.card!.brand, last4: card.card!.last4 } }) : null;
    const data = { response: "joined" as const, userId: payerId, enrollmentConsentId: consentId };
    const participation = existing
      ? await tx.hoaRequestParticipation.update({ where: { id: existing.id }, data })
      : await tx.hoaRequestParticipation.create({ data: { requestId, unitId: consent.unitId, ...data } });
    // Referral attribution belongs to the same committed join, before optional analytics.
    await afterFirstJoin?.(tx);
    const tierEvidence = await notifyPriceLadderUnlock(tx, requestId, s.commitment.guaranteedPerHomeCents);
    return { card: createdCard, participation, tierEvidence, communityId: s.request.communityId };
  });

  // Measure only a newly committed enrollment-card binding, not a setup intent
  // request or an unbound webhook. Identical confirmations do not refresh time.
  if (saved?.card && saved.card.consentId === consentId && saved.card.setupIntentId === setupIntentId) {
    await captureProductEvent({
      userId: payerId, event: "card_saved", eventId: `enrollment:${saved.card.consentId}`,
      occurredAt: saved.card.verifiedAt,
      properties: { requestId, communityId: saved.communityId, role: "homeowner" },
    });
  }
  await captureTierUnlocks(saved?.tierEvidence);
  if (saved) await captureJoinedProductEvent(payerId, requestId, saved.communityId, saved.participation);
  return { joined: true };
}
