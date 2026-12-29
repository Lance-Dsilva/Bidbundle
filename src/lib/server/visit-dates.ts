import "server-only";
/** Which service days can move and which visits can be skipped (#138). */
import { db } from "@/lib/server/db";
import { addDaysToDateKey, zonedDateKey } from "@/lib/server/timezone";

/** Extra days a provider has to make up a missed visit (#141). */
export const CATCH_UP_DAYS = 2;

export type VisitPlan = { id: string; timezone: string; cadenceDays: number; endEffectiveDate: string | null };
type Day = { recurringPlanId?: string | null; recurringLocalDate?: string | null; movedToDate?: string | null };

export const localServiceDate = (day: Day) => day.movedToDate ?? day.recurringLocalDate ?? null;

export async function visitPlans(ids: Array<string | null | undefined>): Promise<Map<string, VisitPlan>> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (!wanted.length) return new Map();
  const rows = await db.recurringPlan.findMany({ where: { id: { in: wanted } }, select: { id: true, timezone: true, cadenceDays: true, endEffectiveDate: true } });
  return new Map(rows.map((row) => [row.id, row]));
}

/** Last local date to make up a missed visit. If the daily job found it late, there is still a day after the notice. */
export function catchUpUntil(plan: Pick<VisitPlan, "timezone">, serviceDate: string, missedAt: Date) {
  return [addDaysToDateKey(serviceDate, CATCH_UP_DAYS), addDaysToDateKey(zonedDateKey(missedAt, plan.timezone), 1)].sort()[1];
}

/**
 * Dates a route day can move to: from tomorrow, so residents get notice; never
 * as far as the next route day; and inside its own month, because the month's
 * bill needs every visit resolved.
 */
export function moveWindow(plan: VisitPlan, routeDate: string, now = new Date()) {
  const [year, month] = routeDate.split("-").map(Number);
  const dates = {
    earliest: [addDaysToDateKey(zonedDateKey(now, plan.timezone), 1), addDaysToDateKey(routeDate, 1 - plan.cadenceDays), `${routeDate.slice(0, 7)}-01`].sort().at(-1)!,
    latest: [addDaysToDateKey(routeDate, plan.cadenceDays - 1), new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10), ...(plan.endEffectiveDate ? [addDaysToDateKey(plan.endEffectiveDate, -1)] : [])].sort()[0],
  };
  return dates.earliest <= dates.latest ? dates : null;
}

/**
 * A visit on day D can be skipped until the end of D minus 2, which is at least
 * 24 hours before D begins. If the provider moved the day, the resident may have
 * heard of it a day ahead, so they can skip until D begins.
 */
export function skipUntil(plan: Pick<VisitPlan, "timezone">, day: Day, now = new Date()) {
  const date = localServiceDate(day);
  if (!date) return null;
  const last = addDaysToDateKey(date, day.movedToDate ? -1 : -2);
  return zonedDateKey(now, plan.timezone) <= last ? last : null;
}

export function movableDay(day: Day & { status: string; visits: Array<{ status: string }> }, plans: Map<string, VisitPlan>) {
  const plan = day.recurringPlanId ? plans.get(day.recurringPlanId) : null;
  if (!plan || !day.recurringLocalDate) return {};
  const open = day.status === "planned" && !day.visits.some((visit) => ["en_route", "in_progress", "completed"].includes(visit.status)) && day.visits.some((visit) => ["unscheduled", "scheduled"].includes(visit.status));
  return { movedFrom: day.movedToDate && day.movedToDate !== day.recurringLocalDate ? day.recurringLocalDate : null, move: open ? moveWindow(plan, day.recurringLocalDate) : null };
}

export function skippableVisit(
  visit: { status: string; billingPayerUserId?: string | null; recurringSubscriptionId?: string | null; skippedByResidentAt?: Date | null },
  day: (Day & { serviceDate: Date }) | undefined, plans: Map<string, VisitPlan>, viewerId: string,
) {
  const plan = day?.recurringPlanId ? plans.get(day.recurringPlanId) : null;
  const canSkip = plan && day && visit.recurringSubscriptionId && visit.billingPayerUserId === viewerId && ["unscheduled", "scheduled"].includes(visit.status);
  return { serviceDate: day?.serviceDate?.toISOString() ?? null, skipUntil: canSkip ? skipUntil(plan, day) : null, skippedByResident: Boolean(visit.skippedByResidentAt) };
}
