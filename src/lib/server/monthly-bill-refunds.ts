import "server-only";

import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { enqueueNotifications } from "@/lib/server/notifications";
import { processRecurringRefund, requestRecurringRefund, type RecurringRefundInput } from "@/lib/server/recurring-refunds";
import { stripeMode } from "@/lib/server/stripe-mode";
import { requireStripeRefundOwner } from "@/lib/server/stripe-test-refunds";

/** Newest bills shown to staff; older ones are in Stripe. */
const BILLS_SHOWN = 200;

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
export const billMonth = (month: string) => new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

export type MonthlyBill = {
  id: string; month: string; home: string; provider: string; status: string; onHold: boolean; amountCents: number; refundedCents: number;
  visits: Array<{ visitId: string; date: string; amountCents: number; refundedCents: number; refunds: Array<{ id: string; state: string; amountCents: number }> }>;
};

/** The monthly bills of one community, for Bundleen staff. The page checks the admin role. */
export async function listMonthlyBills(communityId: string): Promise<MonthlyBill[]> {
  const charges = await db.recurringCharge.findMany({
    where: { communityId, stripeMode: stripeMode() }, orderBy: [{ localMonth: "desc" }, { id: "asc" }], take: BILLS_SHOWN,
    select: { id: true, localMonth: true, unitId: true, providerUserId: true, status: true, reconciliationHoldReason: true, amountCents: true, refundedCents: true },
  });
  if (!charges.length) return [];
  const ids = charges.map((charge) => charge.id);
  const [lines, refunds, units, providers] = await Promise.all([
    db.recurringChargeLine.findMany({ where: { chargeId: { in: ids } }, orderBy: { localDate: "asc" } }),
    db.recurringChargeRefund.findMany({ where: { chargeId: { in: ids } }, orderBy: { createdAt: "desc" }, select: { id: true, lineId: true, status: true, amountCents: true } }),
    db.communityUnit.findMany({ where: { id: { in: charges.map((charge) => charge.unitId) } }, select: { id: true, label: true } }),
    db.user.findMany({ where: { id: { in: charges.map((charge) => charge.providerUserId) } }, select: { id: true, providerProfile: { select: { companyName: true } } } }),
  ]);
  return charges.map((charge) => ({
    id: charge.id, month: charge.localMonth, status: charge.status, onHold: Boolean(charge.reconciliationHoldReason), amountCents: charge.amountCents, refundedCents: charge.refundedCents,
    home: units.find((unit) => unit.id === charge.unitId)?.label ?? "Home",
    provider: providers.find((user) => user.id === charge.providerUserId)?.providerProfile?.companyName ?? "Provider",
    visits: lines.filter((line) => line.chargeId === charge.id).map((line) => ({
      visitId: line.visitId, date: line.localDate, amountCents: line.grossCents, refundedCents: line.refundedCents,
      refunds: refunds.filter((refund) => refund.lineId === line.id).map((refund) => ({ id: refund.id, state: refund.status, amountCents: refund.amountCents })),
    })),
  }));
}

export type RefundResult = { id: string; state: string; amountCents: number; message?: string };

async function process(id: string): Promise<RefundResult> {
  let message: string | undefined;
  // The daily job picks up a refund that could not finish here.
  try { await processRecurringRefund(id); } catch { message = "Saved. Refund processing needs retry or reconciliation; do not create another refund."; }
  const refund = await db.recurringChargeRefund.findUniqueOrThrow({ where: { id }, select: { id: true, status: true, amountCents: true } });
  return { id: refund.id, state: refund.status, amountCents: refund.amountCents, ...(message ? { message } : {}) };
}

/** Refunds the resident's card and takes the provider's part back from their share. */
export async function refundMonthlyVisit(actorUserId: string, visitId: string, input: RecurringRefundInput): Promise<RefundResult> {
  const refund = await requestRecurringRefund(actorUserId, visitId, input);
  const charge = await db.recurringCharge.findUniqueOrThrow({ where: { id: refund.chargeId }, select: { planId: true, payerUserId: true, providerUserId: true, unitId: true, localMonth: true } });
  const [people, unit] = await Promise.all([
    db.user.findMany({ where: { id: { in: [charge.payerUserId, charge.providerUserId] } }, select: { id: true, email: true } }),
    db.communityUnit.findUnique({ where: { id: charge.unitId }, select: { label: true } }),
  ]);
  const month = billMonth(charge.localMonth), notice = { kind: "account" as const, emailPolicy: "required" as const };
  await enqueueNotifications(people.map((user) => user.id === charge.payerUserId
    ? { ...notice, userId: user.id, email: user.email, title: `We are refunding ${usd(refund.amountCents)}`, body: `This is for a visit on your ${month} bill. The money goes back to the card you paid with. Banks usually show it within 5 to 10 business days.`, linkPath: `/app/recurring-plans/${encodeURIComponent(charge.planId)}`, dedupeKey: `monthly-refund:${refund.id}:${user.id}` }
    : { ...notice, userId: user.id, email: user.email, title: `A resident was refunded for a ${month} visit`, body: `Bundleen refunded ${usd(refund.amountCents)} to ${unit?.label ?? "a home"}. Your share of that refund is ${usd(refund.providerDebitCents)}.`, linkPath: "/app/provider/earnings", dedupeKey: `monthly-refund:${refund.id}:${user.id}` }));
  return process(refund.id);
}

export async function retryMonthlyRefund(actorUserId: string, visitId: string, id: string): Promise<RefundResult> {
  await db.$transaction((tx) => requireStripeRefundOwner(tx, actorUserId));
  const line = await db.recurringChargeLine.findUnique({ where: { visitId }, select: { id: true } });
  if (!line || !await db.recurringChargeRefund.findFirst({ where: { id, lineId: line.id }, select: { id: true } })) throw new HoaWorkflowError("Refund not found.", 404);
  return process(id);
}
