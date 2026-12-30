import "server-only";
/**
 * Monthly billing for a standard service (#122 part 3).
 *
 * The provider picks the first service date, which opens billing. A resident
 * who joined then accepts the monthly terms and saves a card. After that the
 * recurring billing already built for #56 generates visits, seals each month
 * and charges for completed visits. Off unless RECURRING_PLANS is on.
 */
import { assertProviderMayWork, assertServiceTakesResidents } from "@/lib/server/provider-coverage-lapse";
import { assertStripePaymentsReady, stripePaymentsReady } from "@/lib/server/stripe-payment-readiness";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma, RecurringPlan } from "@/generated/prisma/client";
import { recurringMonthlyMaximumWithFee } from "@/lib/fee-on-top-amounts";
import { chargeFeeConfig } from "@/lib/server/charge-fee-config";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import {
  FIRST_SERVICE_LEAD_DAYS, highestMonthlyCapCents, homeMonthlyCapCents, JOIN_LEAD_DAYS, nextRouteDay, RATE_CARD_TERMS_VERSION, rateCardTerms, type RateCardTerms, SERVED_HOMES } from "@/lib/server/rate-card-months";
import { sendServiceNotices } from "@/lib/server/service-notices";
import { audit, confirmRecurringSubscription, assertBillsPaid, lockPlan, unpaidBill, recurringCardClient, resident, setUpRecurringCard, subscriptionConsentToken } from "@/lib/server/recurring-plans";
import { recurringMonthBounds } from "@/lib/server/recurring-calendar";
import { requireStripeRecordMode } from "@/lib/server/stripe-provenance";
import { addDaysToDateKey, parseDateKey, zonedDateKey } from "@/lib/server/timezone";
import { residentQuote } from "@/lib/service-templates/resident-quote";
import type { RateCard, ServiceTemplate } from "@/lib/service-templates/schema";

type Tx = Prisma.TransactionClient;
export const rateCardBillingEnabled = () => process.env.RECURRING_PLANS === "1";

function requireEnabled() {
  if (!rateCardBillingEnabled()) throw new HoaWorkflowError("Recurring plans are unavailable.", 503);
}

/** Awarded standard services of this provider that still need a first service date. */
export async function listServicesToSchedule(providerId: string) {
  if (!rateCardBillingEnabled() || !stripePaymentsReady()) return [];
  const agreements = await db.serviceAgreement.findMany({
    where: { providerUserId: providerId, status: "active", pricingBasis: "rate_card" },
    select: { id: true, request: { select: { title: true } }, community: { select: { name: true, hoaProfile: { select: { timezone: true } } } }, _count: { select: { templateEnrollments: { where: { status: "active" } } } } },
    orderBy: { createdAt: "asc" }, take: 100,
  });
  const planned = new Set((await db.recurringPlan.findMany({ where: { agreementId: { in: agreements.map((row) => row.id) } }, select: { agreementId: true } })).map((row) => row.agreementId));
  return agreements.filter((row) => !planned.has(row.id)).map((row) => ({
    agreementId: row.id, title: row.request.title, communityName: row.community.name, homesJoined: row._count.templateEnrollments,
    earliestDate: addDaysToDateKey(zonedDateKey(new Date(), row.community.hoaProfile?.timezone ?? "America/Los_Angeles"), FIRST_SERVICE_LEAD_DAYS),
  }));
}

/**
 * The awarded provider sets the first service date. That weekday becomes the
 * route day. Their rate card is already accepted, so the plan starts active.
 */
export async function setFirstServiceDate(providerId: string, agreementId: string, date: string) {
  requireEnabled();
  // The date starts the residents' time to save a card, so it waits until they can.
  assertStripePaymentsReady();
  if (!parseDateKey(date)) throw new HoaWorkflowError("Choose the first service date.", 400);
  const plan = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "ServiceAgreement" WHERE "id"=${agreementId} FOR UPDATE`;
    const source = await tx.serviceAgreement.findUnique({ where: { id: agreementId }, include: { request: true, community: { include: { hoaProfile: true } } } });
    if (!source || source.providerUserId !== providerId || source.pricingBasis !== "rate_card") throw new HoaWorkflowError("Service not found.", 404);
    const provider = await tx.user.findUnique({ where: { id: providerId }, include: { providerProfile: true } });
    if (provider?.role !== "provider" || !provider.isVerified || provider.providerProfile?.accountStatus !== "active") throw new HoaWorkflowError("Only the active awarded provider can set this date.", 403);
    requireStripeRecordMode(source);
    const existing = await tx.recurringPlan.findUnique({ where: { agreementId } });
    if (existing) {
      if (existing.anchorDate === date) return { id: existing.id };
      throw new HoaWorkflowError("The first service date is already set.", 409);
    }
    if (source.status !== "active" || source.community.status !== "active") throw new HoaWorkflowError("This service is not active.", 409);
    await assertProviderMayWork(tx, agreementId);
    const timezone = source.community.hoaProfile?.timezone;
    if (!timezone) throw new HoaWorkflowError("HOA timezone is required.", 409);
    const earliest = addDaysToDateKey(zonedDateKey(new Date(), timezone), FIRST_SERVICE_LEAD_DAYS);
    if (date < earliest) throw new HoaWorkflowError(`Choose ${earliest} or later. Residents need ${FIRST_SERVICE_LEAD_DAYS} days to save a card and see their price.`, 409);
    const cap = highestMonthlyCapCents(await rateCardTerms(tx, agreementId));
    if (cap < 50 || cap > 10_000_000) throw new HoaWorkflowError("This service's prices need review.", 409);
    const terms = {
      agreementId, requestId: source.requestId, communityId: source.communityId, providerUserId: providerId, scope: source.scope, monthlyPriceCents: cap,
      billingMode: "monthly", timezone, anchorDate: date, cadenceDays: 7, currency: "usd", requiresAfterPhoto: source.request.requiresAfterPhoto, pricingSource: "rate_card", termsVersion: RATE_CARD_TERMS_VERSION,
    };
    const id = randomUUID();
    await tx.recurringPlan.create({ data: { ...terms, id, createdByUserId: providerId, termsToken: createHash("sha256").update(JSON.stringify({ ...terms, id })).digest("hex") } });
    await tx.recurringPlan.update({ where: { id }, data: { status: "active", acceptedAt: new Date() } });
    await tx.hoaServiceRequest.update({ where: { id: source.requestId }, data: { status: "in_progress" } });
    await audit(tx, providerId, source.communityId, id, "rate_card_first_service_date");
    return { id };
  });
  await sendServiceNotices({ agreementId });
  return plan;
}

export type EnrollmentBillingView = {
  /** not_scheduled: no first service date yet. card_needed: joined, no card. active: billed monthly. ending: provider gave notice. */
  state: "not_scheduled" | "card_needed" | "active" | "ending";
  firstServiceDate: string | null;
  /** The home's own first visit date once it has (or if it now sets up) a card. */
  startDate: string | null;
  endDate: string | null;
  /** The home's next visit that has not started or been cancelled. Null when none is planned yet. */
  nextVisitDate: string | null;
  /** Homes with a card, which is the group size that sets the price. */
  homesReady: number;
  /** All-in price for the month being served, and for the next one. `final` once counted. */
  prices: Array<{ month: string; homes: number; totalCents: number; final: boolean }>;
  /** An unpaid bill paused this home's visits, or stops it saving a card (#140). Only for the payer. */
  paymentPlanId: string | null;
  /** Whether this resident paused the service (#131). Null when there is nothing to pause, or it is not theirs. */
  paused: boolean | null;
  /** Another provider takes over this service on `startDate` (#141). */
  replacement: { provider: string; startDate: string } | null;
  /** What the resident accepts when saving a card. Null when there is nothing to accept. */
  offer: { termsToken: string; monthlyMaximumCents: number; feeBps: number; feeMinCents: number } | null;
};

type EnrollmentRow = { id: string; payerUserId: string; membershipId: string; unitId: string; answers: unknown; feeBps: number | null; feeMinCents: number | null };

/** A home still served by the provider this one replaces starts on the day of the change, never before (#141). */
async function changeDate(client: Pick<Tx, "serviceReplacement" | "serviceTemplateEnrollment">, agreementId: string, unitId: string) {
  const changes = await client.serviceReplacement.findMany({ where: { toAgreementId: agreementId }, orderBy: { startDate: "desc" } });
  for (const change of changes) {
    if (await client.serviceTemplateEnrollment.findFirst({ where: { agreementId: change.fromAgreementId, unitId, status: "active" }, select: { id: true } })) return change.startDate;
  }
  return "";
}

function offerTerms(plan: RecurringPlan, terms: RateCardTerms, enrollment: EnrollmentRow, notBefore: string) {
  const soonest = addDaysToDateKey(zonedDateKey(new Date(), plan.timezone), JOIN_LEAD_DAYS);
  const earliest = notBefore > soonest ? notBefore : soonest;
  const startDate = nextRouteDay(plan.anchorDate, earliest);
  const monthlyCapCents = homeMonthlyCapCents(terms, enrollment.answers as Record<string, string>);
  const identity = { enrollmentId: enrollment.id, payerUserId: enrollment.payerUserId, membershipId: enrollment.membershipId, unitId: enrollment.unitId, startDate, monthlyCapCents };
  return { ...identity, termsToken: subscriptionConsentToken(plan.termsToken, identity) };
}

/**
 * The group size that sets this home's price once billing is open: homes with a
 * saved card, or the month's final count. Null before that, when every joined
 * home counts. The headline price uses it, so it matches the bill.
 */
export async function pricedHomes(client: Pick<Tx, "recurringPlan" | "recurringSubscription" | "recurringPlanMonth">, agreementId: string, enrollmentId: string | null): Promise<number | null> {
  if (!rateCardBillingEnabled()) return null;
  const plan = await client.recurringPlan.findUnique({ where: { agreementId } });
  if (!plan || plan.pricingSource !== "rate_card") return null;
  const mine = enrollmentId ? await client.recurringSubscription.findFirst({ where: { planId: plan.id, enrollmentId, status: "active" } }) : null;
  // The month of this home's next bill. Without a card, that is the month a card saved today starts in.
  const today = zonedDateKey(new Date(), plan.timezone);
  const from = mine ? (mine.startDate > today ? mine.startDate : today) : nextRouteDay(plan.anchorDate, addDaysToDateKey(today, JOIN_LEAD_DAYS));
  const held = await heldHomes(client, plan.id, from.slice(0, 7));
  if (held.final) return held.homes;
  return Math.max(1, held.homes, (await client.recurringSubscription.count({ where: { planId: plan.id, ...SERVED_HOMES } })) + (mine && !mine.paymentPausedAt && !mine.residentPausedAt ? 0 : 1));
}

/** The group size already set for this month, or the last month's, which this month's price cannot go above. */
async function heldHomes(client: Pick<Tx, "recurringPlanMonth">, planId: string, month: string) {
  const [year, number] = month.split("-").map(Number);
  const before = new Date(Date.UTC(year, number - 2, 1)).toISOString().slice(0, 7);
  const rows = await client.recurringPlanMonth.findMany({ where: { planId, month: { in: [before, month] } } });
  const mine = rows.find((row) => row.month === month);
  return { homes: mine?.pricedHomes ?? rows.find((row) => row.month === before)?.pricedHomes ?? 0, final: Boolean(mine) };
}

/** Billing part of the resident's service card. Null while billing is off or the home has not joined. */
export async function enrollmentBilling(
  client: Pick<Tx, "recurringPlan" | "recurringSubscription" | "recurringPlanMonth" | "recurringCharge" | "serviceVisit" | "serviceReplacement" | "serviceAgreement" | "serviceTemplateEnrollment">,
  agreementId: string, template: ServiceTemplate, rateCard: RateCard, enrollment: EnrollmentRow | null, viewerId: string,
): Promise<EnrollmentBillingView | null> {
  if (!rateCardBillingEnabled() || !enrollment) return null;
  const plan = await client.recurringPlan.findUnique({ where: { agreementId } });
  const none = { firstServiceDate: null, startDate: null, endDate: null, nextVisitDate: null, homesReady: 0, prices: [], paymentPlanId: null, paused: null, replacement: null, offer: null };
  if (!plan || plan.pricingSource !== "rate_card") return { state: "not_scheduled", ...none };
  const homesReady = await client.recurringSubscription.count({ where: { planId: plan.id, ...SERVED_HOMES } });
  const mine = await client.recurringSubscription.findFirst({ where: { planId: plan.id, enrollmentId: enrollment.id, status: "active" } });
  const answers = enrollment.answers as Record<string, string>;
  const fees = chargeFeeConfig();
  const today = zonedDateKey(new Date(), plan.timezone);
  const current = (plan.anchorDate > today ? plan.anchorDate : today).slice(0, 7);
  const next = recurringMonthBounds(current, plan.timezone).next.slice(0, 7);
  const counted = await client.recurringPlanMonth.findMany({ where: { planId: plan.id, month: { in: [current, next] } } });
  const last = await heldHomes(client, plan.id, current);
  const prices = [current, next].filter((month) => !plan.endEffectiveDate || `${month}-01` < plan.endEffectiveDate).map((month) => {
    const row = counted.find((entry) => entry.month === month);
    const homes = row?.pricedHomes ?? Math.max(1, last.homes, homesReady + (mine && !mine.paymentPausedAt && !mine.residentPausedAt ? 0 : 1));
    return { month, homes, totalCents: residentQuote(template, rateCard, homes, answers, fees).totalCents, final: Boolean(row) };
  });
  const planned = mine ? await client.serviceVisit.findMany({
    where: { recurringSubscriptionId: mine.id, status: { in: ["unscheduled", "scheduled"] } },
    orderBy: { occurrence: { serviceDate: "asc" } }, select: { occurrence: { select: { recurringLocalDate: true, movedToDate: true } } },
  }) : [];
  const nextVisitDate = planned.map(({ occurrence }) => occurrence.movedToDate ?? occurrence.recurringLocalDate).find((date) => date !== null && date >= today) ?? null;
  const replaced = plan.endEffectiveDate ? await client.serviceReplacement.findUnique({ where: { fromAgreementId: agreementId } }) : null;
  const taker = replaced && await client.serviceAgreement.findUnique({ where: { id: replaced.toAgreementId }, select: { provider: { select: { fullName: true, providerProfile: { select: { companyName: true } } } } } });
  const canAccept = plan.status === "active" && !mine && enrollment.payerUserId === viewerId;
  // Joined, but with a bill for this service that failed and is still unpaid: it is paid before a card is saved.
  const owes = canAccept && Boolean(await unpaidBill(client, plan.id, viewerId));
  const offer = canAccept && !owes ? offerTerms(plan, { template, rateCard }, enrollment, await changeDate(client, agreementId, enrollment.unitId)) : null;
  return {
    state: plan.status === "ending" || plan.status === "ended" ? "ending" : mine ? "active" : "card_needed",
    firstServiceDate: plan.anchorDate, startDate: mine?.startDate ?? offer?.startDate ?? null, endDate: plan.endEffectiveDate, nextVisitDate, homesReady, prices,
    paymentPlanId: owes || (mine?.paymentPausedAt && mine.payerUserId === viewerId) ? plan.id : null,
    replacement: replaced && taker ? { provider: taker.provider.providerProfile?.companyName?.trim() || taker.provider.fullName, startDate: replaced.startDate } : null,
    paused: mine?.payerUserId === viewerId ? Boolean(mine.residentPausedAt) : null,
    offer: offer ? { termsToken: offer.termsToken, monthlyMaximumCents: recurringMonthlyMaximumWithFee({ monthlyPriceCents: offer.monthlyCapCents, billingMode: "monthly", cadenceDays: 7 }, fees), ...fees } : null,
  };
}

async function myEnrollment(tx: Tx, userId: string, requestId: string) {
  const enrollment = await tx.serviceTemplateEnrollment.findFirst({ where: { requestId, payerUserId: userId, status: "active" } });
  if (!enrollment) throw new HoaWorkflowError("Join this service first.", 409);
  const plan = await tx.recurringPlan.findUnique({ where: { agreementId: enrollment.agreementId } });
  if (!plan || plan.pricingSource !== "rate_card") throw new HoaWorkflowError("The provider has not set the first service date yet.", 409);
  return { enrollment, planId: plan.id };
}

/** The resident accepts the monthly terms and opens card setup. Nothing is charged. */
export async function startEnrollmentBilling(userId: string, requestId: string, input: { termsToken: string; accepted: boolean }) {
  const stripe = recurringCardClient();
  if (input.accepted !== true) throw new HoaWorkflowError("Accept the monthly billing terms.", 400);
  const { planId, subscription } = await db.$transaction(async (tx) => {
    const found = await myEnrollment(tx, userId, requestId);
    const { plan, payer, membership } = await resident(tx, userId, found.planId);
    // Read again under the plan lock: the resident may have just left.
    const { enrollment } = await myEnrollment(tx, userId, requestId);
    if (membership.id !== enrollment.membershipId || membership.unitId !== enrollment.unitId) throw new HoaWorkflowError("Your home changed. Leave this service and join again.", 409);
    await assertBillsPaid(tx, plan.id, userId);
    await assertServiceTakesResidents(tx, plan.agreementId);
    if (!enrollment.termsAcceptedAt) throw new HoaWorkflowError("The terms changed since you joined. Leave this service, then join again to accept them.", 409);
    const fees = chargeFeeConfig();
    if (enrollment.feeBps !== fees.feeBps || enrollment.feeMinCents !== fees.feeMinCents) throw new HoaWorkflowError("Bundleen’s fee changed since you joined. Leave this service and join again to see the new price.", 409);
    const offer = offerTerms(plan, await rateCardTerms(tx, plan.agreementId), enrollment, await changeDate(tx, plan.agreementId, enrollment.unitId));
    if (offer.termsToken !== input.termsToken) throw new HoaWorkflowError("The terms changed. Review them and try again.", 409);
    const open = await tx.recurringSubscription.findFirst({ where: { planId: plan.id, unitId: enrollment.unitId, status: { in: ["pending", "active"] } } });
    if (open?.status === "active") throw new HoaWorkflowError("Your home already has monthly billing.", 409);
    if (open?.termsToken === offer.termsToken) return { planId: plan.id, subscription: open };
    // An unfinished card setup with older terms makes way for the current ones.
    if (open) await tx.recurringSubscription.update({ where: { id: open.id }, data: { status: "cancelled", stoppedAt: new Date() } });
    const email = payer.email.trim().toLowerCase();
    if (!z.string().email().max(254).safeParse(email).success) throw new HoaWorkflowError("A verified receipt email is required.", 409);
    return {
      planId: plan.id,
      subscription: await tx.recurringSubscription.create({ data: { ...offer, id: randomUUID(), planId: plan.id, currency: plan.currency, termsVersion: RATE_CARD_TERMS_VERSION, receiptEmail: email } }),
    };
  });
  return setUpRecurringCard(stripe, userId, planId, subscription);
}

export async function confirmEnrollmentBilling(userId: string, requestId: string, input: { subscriptionId: string; setupIntentId: string }) {
  const { planId } = await db.$transaction((tx) => myEnrollment(tx, userId, requestId));
  await confirmRecurringSubscription(userId, planId, input.subscriptionId, input.setupIntentId);
  await sendServiceNotices({ payerUserId: userId });
}

/** A service whose provider gave notice, or that ended, takes no new homes. A resident pays an unpaid bill for it before joining again. */
export async function assertPlanTakesHomes(tx: Tx, agreementId: string, userId: string) {
  const plan = await tx.recurringPlan.findUnique({ where: { agreementId }, select: { id: true } });
  if (!plan) return;
  if ((await lockPlan(tx, plan.id)).status !== "active") throw new HoaWorkflowError("The provider is ending this service, so it takes no new homes.", 409);
  await assertBillsPaid(tx, plan.id, userId);
}
