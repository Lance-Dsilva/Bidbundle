import "server-only";
/**
 * Failed monthly payments (#140). The same payment is tried again 3 and 7 days
 * after it first failed. If it is still unpaid, the home's visits pause and it
 * stops counting toward the group price. Paying brings the visits back.
 * Completed visits are still paid to the provider (recurring-transfers.ts).
 */
import Stripe from "stripe";
import type { Prisma, RecurringPlan, RecurringSubscription } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { JOIN_LEAD_DAYS } from "@/lib/server/rate-card-months";
import { recurringMoneyEnabled } from "@/lib/server/recurring-mode";
import { notifyPaymentPause } from "@/lib/server/recurring-payment-notifications";
import { lockRecurringCharge, recordRecurringIntent, recurringIntentMatches, recurringTestClient } from "@/lib/server/recurring-payments";
import { lockPlan, unpaidBill } from "@/lib/server/recurring-plans";
import { stripeMode } from "@/lib/server/stripe-mode";
import { addDaysToDateKey, zonedDateKey } from "@/lib/server/timezone";

const DAY = 86_400_000;
export const RETRY_DAYS = [3, 7] as const;
export const PAUSE_AFTER_DAYS = 7;
/** Calendar days in UTC, so a daily job that starts a little earlier than yesterday is not a day late. */
const utcDay = (at: number) => Math.floor(at / DAY);
const daysSince = (at: Date) => utcDay(Date.now()) - utcDay(at.getTime());

/** Tries the same payment again if a retry is due. It can never charge twice: it is one Stripe payment. */
export async function retryFailedPayment(chargeId: string) {
  const stripe = recurringTestClient();
  const attempt = await db.$transaction(async (tx) => {
    const charge = await lockRecurringCharge(tx, chargeId);
    const wait = RETRY_DAYS[charge.autoRetries];
    if (charge.status !== "failed" || charge.paidAt || charge.reconciliationHoldReason || charge.refundedCents || !charge.stripePaymentIntentId || !charge.firstFailedAt || !wait || daysSince(charge.firstFailedAt) < wait || (charge.lastAutoRetryAt && daysSince(charge.lastAutoRetryAt) < 1)) return null;
    // Counted before Stripe is called, so a crash loses one retry instead of repeating it forever.
    return (await tx.recurringCharge.update({ where: { id: chargeId }, data: { autoRetries: { increment: 1 } } })).autoRetries;
  });
  if (!attempt) return false;
  await db.$transaction(async (tx) => {
    const charge = await lockRecurringCharge(tx, chargeId);
    const attempts = await tx.recurringChargeRecovery.findMany({ where: { chargeId }, orderBy: { sequence: "desc" } });
    let intent = await stripe.paymentIntents.retrieve(charge.stripePaymentIntentId!);
    recurringIntentMatches(intent, charge, attempts.map((row) => row.paymentMethodId));
    if (intent.status === "requires_payment_method" && !charge.reconciliationHoldReason) {
      try {
        intent = await stripe.paymentIntents.confirm(intent.id, { payment_method: attempts[0]?.paymentMethodId ?? charge.paymentMethodId, off_session: true }, { idempotencyKey: `recurring_retry_${chargeId}_${attempt}` });
      } catch (error) {
        if (!(error instanceof Stripe.errors.StripeCardError)) throw error;
        intent = await stripe.paymentIntents.retrieve(intent.id);
      }
    }
    await recordRecurringIntent(tx, charge, intent);
  }, { timeout: 20_000 });
  return true;
}

/**
 * Ends one of a home's two pauses. Once neither is left (`visits`), its held
 * visits come back, from two days ahead so the provider can plan them.
 */
export async function returnHeldVisits(tx: Prisma.TransactionClient, plan: Pick<RecurringPlan, "timezone" | "endEffectiveDate">, sub: Pick<RecurringSubscription, "id" | "stopEffectiveDate">, ended: { paymentPausedAt: null } | { residentPausedAt: null }, visits: boolean) {
  const from = addDaysToDateKey(zonedDateKey(new Date(), plan.timezone), JOIN_LEAD_DAYS);
  await tx.recurringSubscription.update({ where: { id: sub.id }, data: { ...ended, visitsResumeOn: from } });
  if (!visits) return { firstDate: null, resumeOn: from };
  const until = [sub.stopEffectiveDate, plan.endEffectiveDate].filter((date): date is string => Boolean(date)).sort()[0];
  const held = await tx.serviceVisit.findMany({
    where: { recurringSubscriptionId: sub.id, paymentHeld: true, status: "cancelled", occurrence: { recurringLocalDate: { gte: from, ...(until ? { lt: until } : {}) }, OR: [{ movedToDate: null }, { movedToDate: { gte: from } }], status: { notIn: ["completed", "cancelled"] } } },
    select: { id: true, occurrence: { select: { recurringLocalDate: true, movedToDate: true } } },
  });
  if (held.length) await tx.serviceVisit.updateMany({ where: { id: { in: held.map((visit) => visit.id) } }, data: { status: "unscheduled", paymentHeld: false, statusChangedAt: new Date(), stopRank: null, scheduledDate: null } });
  return { firstDate: held.map((visit) => visit.occurrence.movedToDate ?? visit.occurrence.recurringLocalDate!).sort()[0] ?? null, resumeOn: from };
}

/** Pauses or resumes one home so it matches its resident's bills for the service. Safe to repeat. */
export async function applyPaymentPause(subscriptionId: string): Promise<"paused" | "resumed" | null> {
  const found = await db.recurringSubscription.findUnique({ where: { id: subscriptionId }, select: { planId: true } });
  if (!found) return null;
  const change = await db.$transaction(async (tx) => {
    const plan = await lockPlan(tx, found.planId);
    const sub = await tx.recurringSubscription.findUniqueOrThrow({ where: { id: subscriptionId } });
    if (sub.status !== "active") return null;
    const today = zonedDateKey(new Date(), plan.timezone);
    if (sub.paymentPausedAt) {
      if (await unpaidBill(tx, sub.planId, sub.payerUserId)) return null;
      const { firstDate } = await returnHeldVisits(tx, plan, sub, { paymentPausedAt: null }, !sub.residentPausedAt);
      // The resident also paused the service, so nothing starts again yet.
      return sub.residentPausedAt ? null : { outcome: "resumed" as const, since: sub.paymentPausedAt, from: firstDate };
    }
    const overdue = await tx.recurringCharge.findFirst({
      where: { planId: sub.planId, payerUserId: sub.payerUserId, paidAt: null, status: { in: ["failed", "requires_action"] }, reconciliationHoldReason: null, firstFailedAt: { lt: new Date((utcDay(Date.now()) - PAUSE_AFTER_DAYS + 1) * DAY) }, OR: [{ status: "requires_action" }, { autoRetries: RETRY_DAYS.length }] },
      select: { id: true },
    });
    if (!overdue) return null;
    const paused = await tx.recurringSubscription.update({ where: { id: subscriptionId }, data: { paymentPausedAt: new Date() } });
    const visits = await tx.serviceVisit.findMany({ where: { recurringSubscriptionId: subscriptionId, status: { in: ["unscheduled", "scheduled", "en_route"] }, occurrence: { OR: [{ recurringLocalDate: { gte: today } }, { movedToDate: { gte: today } }] } }, select: { id: true } });
    if (visits.length) await tx.serviceVisit.updateMany({ where: { id: { in: visits.map((visit) => visit.id) } }, data: { status: "cancelled", paymentHeld: true, statusChangedAt: new Date() } });
    return { outcome: "paused" as const, since: paused.paymentPausedAt!, from: null };
  }, { timeout: 20_000 });
  if (!change) return null;
  await notifyPaymentPause(subscriptionId, change.outcome, change.since, change.from);
  return change.outcome;
}

/** After a bill is paid: brings back the visits of the home that now holds the resident's service. */
export async function resumeAfterPayment(chargeId: string) {
  const charge = await db.recurringCharge.findUnique({ where: { id: chargeId }, select: { planId: true, payerUserId: true } });
  if (!charge) return;
  for (const sub of await db.recurringSubscription.findMany({ where: { ...charge, status: "active", paymentPausedAt: { not: null } }, select: { id: true } })) await applyPaymentPause(sub.id);
}

/** Homes with a bill that failed and is still unpaid, and homes whose visits are paused. */
export async function homesToCheck(exclude: string[]) {
  if (!recurringMoneyEnabled()) return [];
  return db.$queryRaw<Array<{ id: string }>>`
    SELECT s.id FROM "RecurringSubscription" s
    WHERE s."stripeMode"=${stripeMode()} AND s.status='active' AND NOT (s.id=ANY(${exclude}::text[]))
     AND CASE WHEN s."paymentPausedAt" IS NOT NULL
      THEN NOT EXISTS(SELECT 1 FROM "RecurringCharge" c WHERE c."planId"=s."planId" AND c."payerUserId"=s."payerUserId" AND c.status<>'canceled' AND c."paidAt" IS NULL AND c."firstFailedAt" IS NOT NULL)
      ELSE EXISTS(SELECT 1 FROM "RecurringCharge" c WHERE c."planId"=s."planId" AND c."payerUserId"=s."payerUserId" AND c."paidAt" IS NULL AND c."reconciliationHoldReason" IS NULL AND c.status IN ('failed','requires_action') AND (c.status='requires_action' OR c."autoRetries"=2) AND c."firstFailedAt"::date+${PAUSE_AFTER_DAYS}::integer<=(clock_timestamp() AT TIME ZONE 'UTC')::date) END
    ORDER BY s.id LIMIT 10`;
}

export type FailedPaymentRow = { id: string; home: string; community: string; resident: string; email: string; month: string; amountCents: number; failedAt: string; retries: number; visitsPaused: boolean; providerPaid: boolean; needsReview: boolean };

/** Admin view. The caller has checked the admin role. */
export async function listFailedPayments(): Promise<FailedPaymentRow[]> {
  const charges = await db.recurringCharge.findMany({ where: { stripeMode: stripeMode(), paidAt: null, firstFailedAt: { not: null } }, orderBy: { firstFailedAt: "asc" }, take: 200 });
  const ids = (key: "unitId" | "payerUserId" | "planId") => [...new Set(charges.map((charge) => charge[key]))];
  const [units, payers, subscriptions] = await Promise.all([
    db.communityUnit.findMany({ where: { id: { in: ids("unitId") } }, select: { id: true, label: true, community: { select: { name: true } } } }),
    db.user.findMany({ where: { id: { in: ids("payerUserId") } }, select: { id: true, fullName: true, email: true } }),
    db.recurringSubscription.findMany({ where: { planId: { in: ids("planId") }, payerUserId: { in: ids("payerUserId") }, status: "active", paymentPausedAt: { not: null } }, select: { planId: true, payerUserId: true } }),
  ]);
  return charges.map((charge) => {
    const unit = units.find((row) => row.id === charge.unitId), payer = payers.find((row) => row.id === charge.payerUserId), paused = subscriptions.some((row) => row.planId === charge.planId && row.payerUserId === charge.payerUserId);
    return {
      id: charge.id, home: unit?.label ?? "Unknown home", community: unit?.community.name ?? "", resident: payer?.fullName ?? "Deleted account", email: payer?.email ?? "", month: charge.localMonth, amountCents: charge.cashAmountCents ?? charge.amountCents,
      failedAt: charge.firstFailedAt!.toISOString(), retries: charge.autoRetries, visitsPaused: paused, providerPaid: Boolean(charge.providerAdvancedAt && charge.stripeTransferId), needsReview: Boolean(charge.reconciliationHoldReason),
    };
  });
}
