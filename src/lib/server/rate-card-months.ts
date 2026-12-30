import "server-only";
/**
 * Prices and visit dates of a rate-card recurring plan (#122 part 3).
 *
 * The provider's rate card prices one home by group size. A month's group size
 * is counted once, 7 days before the month, and does not change after that.
 * The database repeats every rule here (migration 20261229000000).
 */
import type { Prisma } from "@/generated/prisma/client";
import { chargeFeeConfig } from "@/lib/server/charge-fee-config";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { recurringMonthBounds, recurringMonthSchedule } from "@/lib/server/recurring-calendar";
import { addDaysToDateKey, daysBetweenDateKeys, zonedDateKey } from "@/lib/server/timezone";
import { providerPriceCents } from "@/lib/service-templates/pricing";
import { PRICE_UNIT_SHORT_LABELS } from "@/lib/service-templates/display";
import { residentQuote } from "@/lib/service-templates/resident-quote";
import { FREQUENCY_QUESTION, MIN_GROUP_HOMES, pricedQuestions, serviceTemplateSchema, type RateCard, type ServiceTemplate } from "@/lib/service-templates/schema";

type Tx = Prisma.TransactionClient;
export const RATE_CARD_TERMS_VERSION = "recurring-rate-card-v1";
/** Residents hear about a month's price this long before it starts. */
export const PRICE_NOTICE_DAYS = 7;
/** Time for homes to save a card, and for the first month's price notice. */
export const FIRST_SERVICE_LEAD_DAYS = 14;
/** A home that saves its card today is first visited on a route day at least this far away. */
export const JOIN_LEAD_DAYS = 2;
const ROUTE_DAYS = 7;
/** Homes that get visits and count toward the group price: neither unpaid (#140) nor paused by the resident (#131). */
export const SERVED_HOMES = { status: "active", paymentPausedAt: null, residentPausedAt: null } as const;
/** Months between visits, for frequencies of at most one visit a month. */
const MONTHLY_INTERVAL: Record<string, number> = { monthly: 1, every_2_months: 2, quarterly: 3 };
/** Most visits a frequency can put in one 31-day month. */
const MOST_VISITS: Record<string, number> = { weekly: 5, every_2_weeks: 3, monthly: 1, every_2_months: 1, quarterly: 1 };

export type RateCardTerms = { template: ServiceTemplate; rateCard: RateCard };

export async function rateCardTerms(tx: Pick<Tx, "serviceAgreementRateCard">, agreementId: string): Promise<RateCardTerms> {
  const row = await tx.serviceAgreementRateCard.findUnique({ where: { agreementId } });
  const template = serviceTemplateSchema.safeParse(row?.templateSnapshot);
  if (!row || !template.success) throw new HoaWorkflowError("This service's prices need review.", 409);
  assertBillable(template.data);
  return { template: template.data, rateCard: row.rateCard as RateCard };
}

/** Weekly service priced by the month, or per-visit service whose frequency each home picks. */
export function assertBillable(template: ServiceTemplate) {
  const monthly = template.priceUnit === "per_home_per_month" && template.frequency.cadence === "weekly";
  const chosen = template.priceUnit === "per_home_per_visit" && template.frequency.cadence === "resident_choice";
  if ((!monthly && !chosen) || template.frequency.season !== "year_round") throw new HoaWorkflowError("Monthly billing is not available for this service yet.", 409);
}

export function homeProviderCents({ template, rateCard }: RateCardTerms, homes: number, answers: Record<string, string>) {
  return providerPriceCents(template, rateCard, Math.max(homes, MIN_GROUP_HOMES), answers).providerCents;
}

/** The most this home can owe the provider in one month: the smallest group's price, every visit done. */
export function homeMonthlyCapCents(terms: RateCardTerms, answers: Record<string, string>) {
  const most = terms.template.priceUnit === "per_home_per_month" ? 1 : MOST_VISITS[answers[FREQUENCY_QUESTION]];
  if (!most) throw new HoaWorkflowError("Choose how often this service visits your home.", 409);
  return homeProviderCents(terms, 1, answers) * most;
}

/** The most any home could owe the provider in one month, whatever it answers. */
export function highestMonthlyCapCents(terms: RateCardTerms) {
  const dearest = Object.fromEntries(terms.template.priceQuestions.map((question) => {
    const cents = (key: string) => terms.rateCard.adjustmentCents[question.key]?.[key] ?? 0;
    return [question.key, question.answers.reduce((best, answer) => cents(answer.key) > cents(best.key) ? answer : best).key];
  }));
  const frequency = terms.template.priceQuestions.find((question) => question.key === FREQUENCY_QUESTION);
  if (frequency && !pricedQuestions(terms.template).includes(frequency)) {
    dearest[FREQUENCY_QUESTION] = frequency.answers.reduce((best, answer) => (MOST_VISITS[answer.key] ?? 0) > (MOST_VISITS[best.key] ?? 0) ? answer : best).key;
  }
  return homeMonthlyCapCents(terms, dearest);
}

export function nextRouteDay(anchorDate: string, earliest: string) {
  const days = Math.max(0, daysBetweenDateKeys(anchorDate, earliest));
  return addDaysToDateKey(anchorDate, Math.ceil(days / ROUTE_DAYS) * ROUTE_DAYS);
}

function monthsBetween(from: string, to: string) {
  const [a, b] = [from, to].map((key) => key.split("-").map(Number));
  return (b[0] - a[0]) * 12 + b[1] - a[1];
}

/**
 * The route days that visit this home in `month`, before start and stop dates apply.
 * "Monthly" keeps the week of the month the home started in; a start in a
 * fifth week moves to the fourth, because not every month has a fifth.
 */
export function homeVisitDates(routeDates: readonly string[], month: string, startDate: string, frequency: string | undefined): string[] {
  if (frequency === undefined || frequency === "weekly") return [...routeDates];
  if (frequency === "every_2_weeks") return routeDates.filter((date) => daysBetweenDateKeys(startDate, date) % 14 === 0);
  const interval = MONTHLY_INTERVAL[frequency];
  if (!interval) throw new HoaWorkflowError("Choose how often this service visits your home.", 409);
  const elapsed = monthsBetween(startDate, month);
  if (elapsed < 0 || elapsed % interval !== 0) return [];
  if (elapsed === 0) return routeDates.filter((date) => date === startDate);
  const week = Math.min(4, Math.ceil(Number(startDate.slice(8)) / 7));
  return routeDates.filter((date) => Math.ceil(Number(date.slice(8)) / 7) === week);
}

type PlanRow = { id: string; agreementId: string; anchorDate: string; cadenceDays: number; timezone: string; monthlyPriceCents: number };

/** Local date from which a month's homes may be counted. */
export function countOpensOn(plan: Pick<PlanRow, "anchorDate">, month: string) {
  const first = `${month}-01`;
  return addDaysToDateKey(plan.anchorDate > first ? plan.anchorDate : first, -PRICE_NOTICE_DAYS);
}

export type MonthPriceNotice = { payerUserId: string; month: string; beforeCents: number; afterCents: number; unit: string };

/**
 * The month's group size, counting it if its time has come. Null while it is
 * too early or no home has saved a card. Caller holds the plan lock.
 * `notices` lists homes whose all-in price differs from the month before.
 */
export async function countedMonth(tx: Tx, plan: PlanRow, terms: RateCardTerms, month: string) {
  const existing = await tx.recurringPlanMonth.findUnique({ where: { planId_month: { planId: plan.id, month } } });
  if (existing) return { row: existing, notices: [] as MonthPriceNotice[] };
  const today = zonedDateKey(new Date(), plan.timezone);
  if (today < countOpensOn(plan, month) || recurringMonthBounds(month, plan.timezone).next <= plan.anchorDate) return null;
  const subscriptions = await tx.recurringSubscription.findMany({ where: { planId: plan.id, ...SERVED_HOMES }, select: { payerUserId: true, enrollmentId: true } });
  if (!subscriptions.length) return null;
  // The database counts again and applies the late-count rule.
  await tx.recurringPlanMonth.create({ data: { planId: plan.id, month, countedHomes: subscriptions.length, pricedHomes: subscriptions.length, countedOn: today } });
  const row = await tx.recurringPlanMonth.findUniqueOrThrow({ where: { planId_month: { planId: plan.id, month } } });
  const before = await tx.recurringPlanMonth.findFirst({ where: { planId: plan.id, month: { lt: month } }, orderBy: { month: "desc" } });
  if (!before) return { row, notices: [] };
  const fees = chargeFeeConfig();
  const enrollments = await tx.serviceTemplateEnrollment.findMany({ where: { id: { in: subscriptions.map((sub) => sub.enrollmentId!) } }, select: { id: true, answers: true } });
  const notices = subscriptions.flatMap((sub): MonthPriceNotice[] => {
    const answers = enrollments.find((enrollment) => enrollment.id === sub.enrollmentId)?.answers as Record<string, string> | undefined;
    if (!answers) return [];
    const quote = (homes: number) => residentQuote(terms.template, terms.rateCard, homes, answers, fees).totalCents;
    const beforeCents = quote(before.pricedHomes), afterCents = quote(row.pricedHomes);
    return afterCents !== beforeCents ? [{ payerUserId: sub.payerUserId, month, beforeCents, afterCents, unit: PRICE_UNIT_SHORT_LABELS[terms.template.priceUnit] }] : [];
  });
  return { row, notices };
}

/** Provider amount for each visit date of one home in a counted month. */
export function homeMonthVisits(plan: PlanRow, terms: RateCardTerms, month: string, pricedHomes: number, startDate: string, answers: Record<string, string>) {
  const price = homeProviderCents(terms, pricedHomes, answers);
  if (terms.template.priceUnit === "per_home_per_month") {
    return recurringMonthSchedule({ ...plan, monthlyPriceCents: price }, month).map(({ localDate, allocatedCents }) => ({ localDate, allocatedCents }));
  }
  const route = recurringMonthSchedule(plan, month).map((day) => day.localDate);
  return homeVisitDates(route, month, startDate, answers[FREQUENCY_QUESTION]).map((localDate) => ({ localDate, allocatedCents: price }));
}

/** Leaving a service that is about to change provider also leaves the new provider's. Call inside the leaving transaction. */
export async function leaveReplacement(tx: Tx, home: { agreementId: string; unitId: string; payerUserId: string }) {
  const replacement = await tx.serviceReplacement.findUnique({ where: { fromAgreementId: home.agreementId } });
  if (!replacement) return;
  await tx.$queryRaw`SELECT "id" FROM "ServiceAgreement" WHERE "id"=${replacement.toAgreementId} FOR UPDATE`;
  const next = await tx.serviceTemplateEnrollment.findFirst({ where: { agreementId: replacement.toAgreementId, unitId: home.unitId, payerUserId: home.payerUserId, status: "active" } });
  if (!next) return;
  await tx.serviceTemplateEnrollment.update({ where: { id: next.id }, data: { status: "cancelled", cancelledAt: new Date() } });
}
