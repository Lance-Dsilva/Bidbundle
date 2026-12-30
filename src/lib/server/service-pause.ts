import "server-only";
/**
 * A resident pauses a monthly service while away and resumes it later (#131).
 * Paused homes get no visits, pay nothing for them, and do not count toward the
 * group price of months counted meanwhile. Visits too close to skip still happen.
 */
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { enqueueNotifications } from "@/lib/server/notifications";
import { rateCardBillingEnabled } from "@/lib/server/rate-card-billing";
import { returnHeldVisits } from "@/lib/server/recurring-payment-pause";
import { audit, lockPlan } from "@/lib/server/recurring-plans";
import { zonedDateKey } from "@/lib/server/timezone";
import { localServiceDate, skipUntil } from "@/lib/server/visit-dates";

const longDay = (date: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export async function setServicePause(userId: string, requestId: string, paused: boolean) {
  if (!rateCardBillingEnabled()) throw new HoaWorkflowError("Recurring service is unavailable.", 503);
  const enrollment = await db.serviceTemplateEnrollment.findFirst({ where: { requestId, payerUserId: userId, status: "active" }, select: { id: true, agreement: { select: { request: { select: { title: true } }, community: { select: { name: true } } } } } });
  const found = enrollment ? await db.recurringSubscription.findFirst({ where: { enrollmentId: enrollment.id, payerUserId: userId, status: "active" }, select: { id: true, planId: true } }) : null;
  if (!enrollment || !found) throw new HoaWorkflowError("You have no monthly service here to pause.", 409);

  const change = await db.$transaction(async (tx) => {
    const plan = await lockPlan(tx, found.planId);
    const sub = await tx.recurringSubscription.findUniqueOrThrow({ where: { id: found.id } });
    if (sub.status !== "active") throw new HoaWorkflowError("You have no monthly service here to pause.", 409);
    if (Boolean(sub.residentPausedAt) === paused) return null;
    const about = { plan, unitId: sub.unitId, owes: Boolean(sub.paymentPausedAt) };
    if (!paused) {
      const { firstDate, resumeOn } = await returnHeldVisits(tx, plan, sub, { residentPausedAt: null }, !sub.paymentPausedAt);
      await audit(tx, userId, plan.communityId, plan.id, "recurring_home_resumed", { subscriptionId: sub.id, from: resumeOn });
      return { ...about, at: sub.residentPausedAt!, date: firstDate };
    }
    const { residentPausedAt } = await tx.recurringSubscription.update({ where: { id: sub.id }, data: { residentPausedAt: new Date() } });
    const today = zonedDateKey(new Date(), plan.timezone);
    const open = await tx.serviceVisit.findMany({
      where: { recurringSubscriptionId: sub.id, missedAt: null, status: { in: ["unscheduled", "scheduled", "en_route", "in_progress"] }, occurrence: { OR: [{ recurringLocalDate: { gte: today } }, { movedToDate: { gte: today } }] } },
      select: { id: true, status: true, occurrence: { select: { recurringLocalDate: true, movedToDate: true } } },
    });
    const held = open.filter((visit) => ["unscheduled", "scheduled"].includes(visit.status) && skipUntil(plan, visit.occurrence));
    if (held.length) await tx.serviceVisit.updateMany({ where: { id: { in: held.map((visit) => visit.id) } }, data: { status: "cancelled", paymentHeld: true, statusChangedAt: new Date() } });
    await audit(tx, userId, plan.communityId, plan.id, "recurring_home_paused", { subscriptionId: sub.id, visits: held.length });
    // The latest visit that is too close to stop.
    const kept = open.filter((visit) => !held.includes(visit)).map((visit) => localServiceDate(visit.occurrence)!).filter((date) => date >= today).sort().at(-1) ?? null;
    return { ...about, at: residentPausedAt!, date: kept };
  }, { timeout: 20_000 });
  if (!change) return;

  const [people, unit] = await Promise.all([
    db.user.findMany({ where: { id: { in: [userId, change.plan.providerUserId] } }, select: { id: true, email: true } }),
    db.communityUnit.findUniqueOrThrow({ where: { id: change.unitId }, select: { label: true } }),
  ]);
  const service = enrollment.agreement.request.title, home = `${unit.label}, ${enrollment.agreement.community.name}`;
  const from = change.date ? `from ${longDay(change.date)}` : "on the next route day";
  const text = (forResident: boolean) => paused
    ? forResident
      ? [`Your ${service} is paused`, `You get no visits and pay for none until you resume.${change.date ? ` The visit on ${longDay(change.date)} is too close to stop, so it still happens and is charged if completed.` : ""} Resume any time from your community page.`]
      : [`${home} paused ${service}`, `Please do not visit ${home} until we tell you it resumed.${change.date ? ` The visit on ${longDay(change.date)} still happens.` : ""} You are paid for completed visits when the resident pays.`]
    : forResident
      ? [`Your ${service} is on again`, change.owes ? "You resumed the service, but a bill is still unpaid. Visits start again after you pay it." : `Your visits start again ${from}. You pay only for completed visits.`]
      : [`${home} resumed ${service}`, `Visits to ${home} start again ${from}. Please add the home back to your day plan.`];
  try {
    // While a bill is unpaid the home stays off the provider's route, so there is nothing to tell them.
    await enqueueNotifications(people.filter((person) => person.id === userId || paused || !change.owes).map((person) => {
      const [title, body] = text(person.id === userId);
      return { userId: person.id, email: person.email, kind: "schedule" as const, emailPolicy: "required" as const, linkPath: person.id === userId ? "/app/homeowner/community" : "/app/provider/schedule", title, body, dedupeKey: `home-${paused ? "paused" : "resumed"}:${found.id}:${change.at.getTime()}:${person.id}` };
    }));
  } catch (error) {
    // The pause is saved by now, so a notice that fails must not report it as failed.
    console.error("[service-pause] notice failed", error instanceof Error ? error.name : "unknown");
  }
}
