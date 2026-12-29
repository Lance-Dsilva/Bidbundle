import "server-only";
/** A provider moves a service day; a resident skips one visit (#138). */
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { enqueueNotifications } from "@/lib/server/notifications";
import { rateCardBillingEnabled } from "@/lib/server/rate-card-billing";
import { audit, lockPlan } from "@/lib/server/recurring-plans";
import { parseDateKey, zonedToUtc } from "@/lib/server/timezone";
import { localServiceDate, moveWindow, skipUntil } from "@/lib/server/visit-dates";

export const MOVE_REASONS = { weather: "because of the weather", holiday: "because of a holiday", provider: "because of a change on the provider’s side" } as const;
export type MoveReason = keyof typeof MOVE_REASONS;

const longDay = (date: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

function requireEnabled() {
  if (!rateCardBillingEnabled()) throw new HoaWorkflowError("Recurring service is unavailable.", 503);
}

/** The change is saved by now, so a notice that fails must not report it as failed. */
async function notify(intents: Parameters<typeof enqueueNotifications>[0]) {
  try {
    await enqueueNotifications(intents);
  } catch (error) {
    console.error("[visit-changes] notice failed", error instanceof Error ? error.name : "unknown");
  }
}

export async function moveServiceDay(providerId: string, occurrenceId: string, input: { date: string; reason: MoveReason }) {
  requireEnabled();
  const parts = parseDateKey(input.date);
  if (!parts) throw new HoaWorkflowError("Choose the new date.", 400);
  const found = await db.serviceOccurrence.findUnique({ where: { id: occurrenceId }, select: { recurringPlanId: true, agreement: { select: { providerUserId: true } } } });
  if (!found?.recurringPlanId || found.agreement.providerUserId !== providerId) throw new HoaWorkflowError("That service day does not exist.", 404);
  const planId = found.recurringPlanId;
  const moved = await db.$transaction(async (tx) => {
    const plan = await lockPlan(tx, planId);
    await tx.$queryRaw`SELECT "id" FROM "ServiceOccurrence" WHERE "id"=${occurrenceId} FOR UPDATE`;
    const day = await tx.serviceOccurrence.findUniqueOrThrow({ where: { id: occurrenceId }, include: { visits: { select: { id: true, status: true, billingPayerUserId: true } }, agreement: { select: { status: true, request: { select: { title: true } }, community: { select: { name: true } } } } } });
    const from = localServiceDate(day)!;
    if (from === input.date) return null;
    if (day.agreement.status !== "active") throw new HoaWorkflowError("This agreement is no longer active.", 409);
    if (day.status !== "planned" || day.visits.some((visit) => ["en_route", "in_progress", "completed"].includes(visit.status))) throw new HoaWorkflowError("Work on this day has started, so it cannot move.", 409);
    const window = moveWindow(plan, day.recurringLocalDate!);
    if (!window) throw new HoaWorkflowError("This day can no longer move.", 409);
    if (input.date < window.earliest || input.date > window.latest) throw new HoaWorkflowError(`Choose a date from ${longDay(window.earliest)} to ${longDay(window.latest)}.`, 409);
    if (await tx.serviceOccurrence.findFirst({ where: { recurringPlanId: planId, id: { not: occurrenceId }, status: { not: "cancelled" }, OR: [{ movedToDate: input.date }, { movedToDate: null, recurringLocalDate: input.date }] }, select: { id: true } })) throw new HoaWorkflowError("You already have a service day on that date.", 409);
    const serviceDate = zonedToUtc(parts.year, parts.month, parts.day, 720, plan.timezone).instant;
    const saved = await tx.serviceOccurrence.update({ where: { id: occurrenceId }, data: { movedToDate: input.date, serviceDate } });
    await tx.serviceVisit.updateMany({ where: { occurrenceId, status: "scheduled" }, data: { scheduledDate: serviceDate } });
    await audit(tx, providerId, plan.communityId, planId, "recurring_day_moved", { occurrenceId, from, to: input.date, reason: input.reason });
    const open = day.visits.filter((visit) => ["unscheduled", "scheduled"].includes(visit.status));
    return { from, title: day.agreement.request.title, community: day.agreement.community.name, at: saved.updatedAt.getTime(), payers: [...new Set(open.map((visit) => visit.billingPayerUserId!))] };
  });
  if (!moved) return;
  const payers = await db.user.findMany({ where: { id: { in: moved.payers } }, select: { id: true, email: true } });
  await notify(payers.map((payer) => ({
    userId: payer.id, email: payer.email, kind: "schedule" as const, emailPolicy: "required" as const, linkPath: "/app/homeowner/community",
    title: `Your ${moved.title} visit moved to ${longDay(input.date)}`,
    body: `The visit planned for ${longDay(moved.from)} at ${moved.community} is now on ${longDay(input.date)}, ${MOVE_REASONS[input.reason]}. Your price does not change. If the new day does not work for you, you can skip this visit until the day before, and you are not charged for it.`,
    dedupeKey: `visit-moved:${occurrenceId}:${input.date}:${moved.at}:${payer.id}`,
  })));
}

/** The resident who pays for the visit skips it. It is not charged. */
export async function skipVisit(userId: string, visitId: string) {
  requireEnabled();
  const found = await db.serviceVisit.findUnique({ where: { id: visitId }, select: { billingPayerUserId: true, recurringSubscriptionId: true, occurrence: { select: { recurringPlanId: true } } } });
  if (!found?.recurringSubscriptionId || !found.occurrence.recurringPlanId || found.billingPayerUserId !== userId) throw new HoaWorkflowError("That visit does not exist.", 404);
  const planId = found.occurrence.recurringPlanId;
  const skipped = await db.$transaction(async (tx) => {
    const plan = await lockPlan(tx, planId);
    const visit = await tx.serviceVisit.findUniqueOrThrow({ where: { id: visitId }, include: { unit: { select: { label: true } }, occurrence: { include: { agreement: { select: { request: { select: { title: true } }, community: { select: { name: true } } } } } } } });
    if (visit.skippedByResidentAt) return null;
    if (!["unscheduled", "scheduled"].includes(visit.status)) throw new HoaWorkflowError("This visit can no longer be skipped.", 409);
    const date = localServiceDate(visit.occurrence)!;
    if (!skipUntil(plan, visit.occurrence)) throw new HoaWorkflowError("It is too late to skip this visit. Skipping needs at least 24 hours’ notice before the day of the visit.", 409);
    const now = new Date();
    const { count } = await tx.serviceVisit.updateMany({ where: { id: visitId, status: { in: ["unscheduled", "scheduled"] } }, data: { status: "skipped", statusChangedAt: now, skippedByResidentAt: now } });
    if (!count) throw new HoaWorkflowError("This visit changed. Refresh and try again.", 409);
    await audit(tx, userId, plan.communityId, planId, "recurring_visit_skipped", { visitId, date });
    return { date, providerId: plan.providerUserId, home: visit.unit?.label ?? "A home", title: visit.occurrence.agreement.request.title, community: visit.occurrence.agreement.community.name };
  });
  if (!skipped) return;
  const provider = await db.user.findUnique({ where: { id: skipped.providerId }, select: { id: true, email: true } });
  if (provider) await notify([{
    userId: provider.id, email: provider.email, kind: "schedule", emailPolicy: "required", linkPath: "/app/provider/schedule",
    title: `${skipped.home} skipped ${longDay(skipped.date)}`,
    body: `${skipped.home}, ${skipped.community} skipped the ${skipped.title} visit on ${longDay(skipped.date)}. Please do not visit it that day. The resident is not charged for it, and later visits stay as planned.`,
    dedupeKey: `visit-skipped:${visitId}`,
  }]);
}
