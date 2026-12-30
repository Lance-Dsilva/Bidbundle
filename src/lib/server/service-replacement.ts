import "server-only";
/**
 * A backup provider takes over a monthly service (#141, owner decision
 * December 30, 2026: homes move automatically, get a notice and can leave at once).
 *
 * The backup provider is awarded a request for the same service in the same
 * community, and sets its first service date, as usual. An admin then moves the
 * homes: each gets a sign-up and monthly billing under the backup provider's own
 * agreement, with the card it already saved. The old service ends on the day the
 * new one starts. The database repeats every rule (ServiceReplacement guard),
 * including that no home can cost more than before.
 */
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { chargeFeeConfig } from "@/lib/server/charge-fee-config";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { rateCardBillingEnabled } from "@/lib/server/rate-card-billing";
import { homeMonthlyCapCents, nextRouteDay, RATE_CARD_TERMS_VERSION, rateCardTerms } from "@/lib/server/rate-card-months";
import { audit, cancelFuture, lockPlan, subscriptionConsentToken } from "@/lib/server/recurring-plans";
import { sendServiceNotices } from "@/lib/server/service-notices";
import { addDaysToDateKey, zonedDateKey } from "@/lib/server/timezone";
import { snapshotDisplay } from "@/lib/service-templates/display";
import type { RateCard } from "@/lib/service-templates/schema";

type Tx = Prisma.TransactionClient;
/** Residents hear about the new provider at least this long before its first visit. */
export const REPLACEMENT_NOTICE_DAYS = 7;

/** No tier and no extra may cost more. The database checks the same (bundleen_rate_card_not_higher). */
export function rateCardNotHigher(next: RateCard, old: RateCard) {
  const extras = (card: RateCard, question: string, answer: string) => card.adjustmentCents[question]?.[answer] ?? 0;
  return (Object.keys(old.tierCents) as Array<keyof RateCard["tierCents"]>).every((tier) => next.tierCents[tier] <= old.tierCents[tier])
    && [next, old].every((card) => Object.entries(card.adjustmentCents).every(([question, answers]) => Object.keys(answers).every((answer) => extras(next, question, answer) <= extras(old, question, answer))));
}

/** First route day with enough notice, in a month whose price is not set yet. */
async function moveDate(tx: Pick<Tx, "recurringPlanMonth">, plan: { id: string; anchorDate: string; timezone: string }, now = new Date()) {
  let date = nextRouteDay(plan.anchorDate, addDaysToDateKey(zonedDateKey(now, plan.timezone), REPLACEMENT_NOTICE_DAYS));
  const counted = new Set((await tx.recurringPlanMonth.findMany({ where: { planId: plan.id }, select: { month: true } })).map((row) => row.month));
  while (counted.has(date.slice(0, 7))) date = addDaysToDateKey(date, 7);
  return date;
}

const agreementSelect = {
  id: true, communityId: true, providerUserId: true,
  provider: { select: { fullName: true, email: true, providerProfile: { select: { companyName: true } } } },
  community: { select: { name: true } },
  rateCard: { select: { templateHash: true, templateSnapshot: true, rateCard: true } },
} as const;

export type BackupCandidate = { agreementId: string; provider: string; status: "ready" | "no_first_date" | "costs_more"; startDate: string | null };
export type ReplaceableService = { agreementId: string; service: string; community: string; provider: string; providerEmail: string; homes: number; endsOn: string | null; replacement: { provider: string; startDate: string } | null; candidates: BackupCandidate[] };

/** Admin view of every running monthly service and who could take it over. The caller has checked the admin role. */
export async function listReplaceableServices(): Promise<ReplaceableService[]> {
  if (!rateCardBillingEnabled()) return [];
  const plans = await db.recurringPlan.findMany({ where: { pricingSource: "rate_card", status: { in: ["active", "ending"] } }, orderBy: { createdAt: "asc" }, take: 200 });
  if (!plans.length) return [];
  const agreements = await db.serviceAgreement.findMany({ where: { status: "active", pricingBasis: "rate_card", communityId: { in: [...new Set(plans.map((plan) => plan.communityId))] } }, select: agreementSelect });
  const [replacements, homes] = await Promise.all([
    db.serviceReplacement.findMany({ where: { fromAgreementId: { in: agreements.map((row) => row.id) } } }),
    db.recurringSubscription.groupBy({ by: ["planId"], where: { planId: { in: plans.map((plan) => plan.id) }, status: "active" }, _count: { _all: true } }),
  ]);
  const name = (row: (typeof agreements)[number]) => row.provider.providerProfile?.companyName?.trim() || row.provider.fullName;
  const rows: ReplaceableService[] = [];
  for (const plan of plans) {
    const mine = agreements.find((row) => row.id === plan.agreementId);
    if (!mine?.rateCard) continue;
    const done = replacements.find((row) => row.fromAgreementId === mine.id);
    const taker = done && agreements.find((row) => row.id === done.toAgreementId);
    const candidates: BackupCandidate[] = [];
    if (!done) for (const other of agreements) {
      if (other.communityId !== mine.communityId || other.providerUserId === mine.providerUserId || other.rateCard?.templateHash !== mine.rateCard.templateHash || replacements.some((row) => row.fromAgreementId === other.id)) continue;
      const next = plans.find((row) => row.agreementId === other.id);
      if (next && next.status !== "active") continue;
      const status = !rateCardNotHigher(other.rateCard.rateCard as RateCard, mine.rateCard.rateCard as RateCard) ? "costs_more" : next ? "ready" : "no_first_date";
      candidates.push({ agreementId: other.id, provider: name(other), status, startDate: status === "ready" ? await moveDate(db, next!) : null });
    }
    rows.push({
      agreementId: mine.id, service: snapshotDisplay(mine.rateCard.templateSnapshot)?.displayName ?? "Service", community: mine.community.name, provider: name(mine), providerEmail: mine.provider.email,
      homes: homes.find((row) => row.planId === plan.id)?._count._all ?? 0, endsOn: plan.endEffectiveDate,
      replacement: done ? { provider: taker ? name(taker) : "Another provider", startDate: done.startDate } : null, candidates,
    });
  }
  return rows;
}

/** Moves the homes. `expectedStartDate` is the date the admin saw; if it moved on, they review it again. */
export async function replaceProvider(adminId: string, input: { fromAgreementId: string; toAgreementId: string; expectedStartDate: string }) {
  if (!rateCardBillingEnabled()) throw new HoaWorkflowError("Recurring plans are unavailable.", 503);
  const { fromAgreementId, toAgreementId } = input;
  const result = await db.$transaction(async (tx) => {
    const found = await tx.recurringPlan.findMany({ where: { agreementId: { in: [fromAgreementId, toAgreementId] }, pricingSource: "rate_card" }, select: { id: true, agreementId: true } });
    const ids = [fromAgreementId, toAgreementId].map((id) => found.find((row) => row.agreementId === id)?.id);
    if (!ids[0] || !ids[1] || ids[0] === ids[1]) throw new HoaWorkflowError("Service not found.", 404);
    // Always the old service first, so two moves cannot wait on each other.
    const old = await lockPlan(tx, ids[0]), next = await lockPlan(tx, ids[1]);
    const existing = await tx.serviceReplacement.findUnique({ where: { fromAgreementId } });
    if (existing) {
      if (existing.toAgreementId === toAgreementId) return { startDate: existing.startDate, moved: 0, already: true };
      throw new HoaWorkflowError("Another provider already takes over this service.", 409);
    }
    if (!["active", "ending"].includes(old.status) || next.status !== "active") throw new HoaWorkflowError("Both services must be running.", 409);
    const [oldTerms, nextTerms] = [await rateCardTerms(tx, fromAgreementId), await rateCardTerms(tx, toAgreementId)];
    if (!rateCardNotHigher(nextTerms.rateCard, oldTerms.rateCard)) throw new HoaWorkflowError("This provider costs more for some homes. A backup provider must cost the same or less.", 409);
    const startDate = await moveDate(tx, next);
    if (startDate !== input.expectedStartDate) throw new HoaWorkflowError("The first possible date changed. Review it and try again.", 409);

    await tx.serviceReplacement.create({ data: { id: randomUUID(), fromAgreementId, toAgreementId, startDate, createdByUserId: adminId } });
    const moved = await moveHomes(tx, { old, next, terms: nextTerms, startDate, toAgreementId });
    // The old service ends the day the new one starts. A provider that gave notice for an earlier day keeps that day.
    if (old.status === "active") await tx.recurringPlan.update({ where: { id: old.id }, data: { status: "ending", endRequestedAt: new Date(), endEffectiveDate: startDate } });
    else if (old.endEffectiveDate! > startDate) await tx.recurringPlan.update({ where: { id: old.id }, data: { endEffectiveDate: startDate } });
    for (const sub of await tx.recurringSubscription.findMany({ where: { planId: old.id, status: "active" }, select: { id: true } })) await cancelFuture(tx, sub.id, startDate);
    await audit(tx, adminId, old.communityId, old.id, "recurring_provider_replaced", { toAgreementId, startDate, homes: moved });
    return { startDate, moved, already: false };
  }, { timeout: 30_000 });
  await sendServiceNotices({ agreementId: fromAgreementId });
  return result;
}

type Plan = Awaited<ReturnType<typeof lockPlan>>;

/** Homes that moved out, or whose bill is unpaid, are left behind: their service ends with the old provider. */
async function moveHomes(tx: Tx, { old, next, terms, startDate, toAgreementId }: { old: Plan; next: Plan; terms: Awaited<ReturnType<typeof rateCardTerms>>; startDate: string; toAgreementId: string }) {
  const agreement = await tx.serviceAgreement.findUniqueOrThrow({ where: { id: toAgreementId }, include: { rateCard: true } });
  const enrollments = await tx.serviceTemplateEnrollment.findMany({ where: { agreementId: old.agreementId, status: "active" }, include: { membership: true, payer: true }, orderBy: { id: "asc" } });
  const subscriptions = await tx.recurringSubscription.findMany({ where: { planId: old.id, status: "active" } });
  const fees = chargeFeeConfig();
  let moved = 0;
  for (const home of enrollments) {
    const sub = subscriptions.find((row) => row.enrollmentId === home.id);
    if (home.membership.status !== "active" || home.membership.unitId !== home.unitId || !home.payer.isVerified || home.payer.role !== "homeowner" || sub?.paymentPausedAt) continue;
    if (home.feeBps !== fees.feeBps || home.feeMinCents !== fees.feeMinCents) throw new HoaWorkflowError("Bundleen’s fee changed since a home joined, so its price would change. Homes can’t be moved.", 409);
    // A home that already joined the new service by itself stays as it is.
    if (await tx.serviceTemplateEnrollment.findFirst({ where: { agreementId: toAgreementId, unitId: home.unitId, status: "active" }, select: { id: true } })) continue;
    const enrollment = await tx.serviceTemplateEnrollment.create({ data: {
      id: randomUUID(), agreementId: toAgreementId, requestId: agreement.requestId, communityId: agreement.communityId, unitId: home.unitId, membershipId: home.membershipId, payerUserId: home.payerUserId,
      answers: home.answers as Prisma.InputJsonValue, templateHash: agreement.rateCard!.templateHash, feeBps: home.feeBps, feeMinCents: home.feeMinCents,
    } });
    moved += 1;
    if (!sub) continue;
    const identity = { enrollmentId: enrollment.id, payerUserId: sub.payerUserId, membershipId: sub.membershipId, unitId: sub.unitId, startDate, monthlyCapCents: homeMonthlyCapCents(terms, home.answers as Record<string, string>) };
    const id = randomUUID();
    await tx.recurringSubscription.create({ data: { ...identity, id, planId: next.id, movedFromId: sub.id, currency: next.currency, termsVersion: RATE_CARD_TERMS_VERSION, termsToken: subscriptionConsentToken(next.termsToken, identity), receiptEmail: home.payer.email.trim().toLowerCase() } });
    await tx.recurringSubscription.update({ where: { id }, data: { status: "active", customerId: sub.customerId, paymentMethodId: sub.paymentMethodId, setupIntentId: sub.setupIntentId, cardVerifiedAt: new Date() } });
    if (sub.residentPausedAt) await tx.recurringSubscription.update({ where: { id }, data: { residentPausedAt: new Date() } });
  }
  return moved;
}
