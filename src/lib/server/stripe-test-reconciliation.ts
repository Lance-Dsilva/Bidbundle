import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { stripeMode, stripeLivemode } from "@/lib/server/stripe-mode";
import { requireStripeRecordMode } from "@/lib/server/stripe-provenance";

import { requireSandboxStripeStorage } from "@/lib/server/stripe-storage-guard";
import { reconcileRecurringFinancialEvent } from "@/lib/server/recurring-financial-events";
import { notifyStripeTestPaymentProblem } from "@/lib/server/stripe-test-payment-notifications";
import "server-only";
import { isStripeSecretKeyForMode } from "@/lib/server/stripe-mode";
import { FINANCIAL_EVENT_TYPES, reconcileStripeFinancialEvent } from "@/lib/server/stripe-financial-events";
import { db } from "@/lib/server/db";
import { chargeStripeTestVisit } from "@/lib/server/stripe-test-payments";
import { transferStripeTestPayment } from "@/lib/server/stripe-test-transfers";
import { refreshStripeTestPayouts } from "@/lib/server/stripe-test-connect";
import { finalizeFinitePaymentAnalytics } from "@/lib/server/product-analytics-payments";

/** Authenticated job caller only. Inbox processing is retry-safe; event payloads are not trusted state. */
export async function reconcileStripeTestPayments(limit = 3, deadline = Infinity) {
  requireSandboxStripeStorage();
  const result = { processed: 0, refreshed: 0, failed: 0 };
  const payments = stripeFeatureEnabled("PAYMENTS");
  const connect = stripeFeatureEnabled("CONNECT");
  const transfers = stripeFeatureEnabled("TRANSFERS");
  const financial = isStripeSecretKeyForMode(process.env.STRIPE_SECRET_KEY);
  if (!payments && !connect && !transfers && !financial) return result;
  const take = Math.min(50, Math.max(1, Math.floor(limit)));
  const types = [
    ...(financial ? FINANCIAL_EVENT_TYPES : []),
    ...(payments ? ["payment_intent.succeeded", "payment_intent.payment_failed", "payment_intent.requires_action"] : []),
    ...(connect ? ["account.updated"] : []),
  ];
  const events = await db.stripeTestEvent.findMany({ where: { stripeMode: stripeMode(), processedAt: null, OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: new Date() } }], eventType: { in: types } }, orderBy: { receivedAt: "asc" }, take });
  // The first three of each kind always run; more only while there is time.
  const late = (done: number) => done >= 3 && Date.now() >= deadline;
  for (const [index, event] of events.entries()) {
    if (late(index)) break;
    try {
      if ((stripeMode() === "test" || process.env.RECURRING_PLANS === "1") && await reconcileRecurringFinancialEvent(event.id)) { result.processed += 1; continue; }
      if (FINANCIAL_EVENT_TYPES.includes(event.eventType)) {
        await reconcileStripeFinancialEvent(event.id); result.processed += 1; continue;
      }
      if (event.eventType === "account.updated") {
        if (!event.accountId || event.accountId !== event.objectId) throw new Error("Invalid connected account reference");
        const profile = await db.providerProfile.findUnique({ where: stripeLivemode() ? { stripeLiveAccountId: event.accountId } : { stripeTestAccountId: event.accountId }, select: { userId: true } });
        if (profile) await refreshStripeTestPayouts(profile.userId);
      } else {
        if (event.accountId) throw new Error("Unexpected connected payment event");
        const payment = await db.stripeTestPayment.findUnique({ where: { stripePaymentIntentId: event.objectId }, select: { stripeMode: true, visitId: true } });
    if (payment) requireStripeRecordMode(payment);
        if (payment) {
          await chargeStripeTestVisit(payment.visitId); await notifyStripeTestPaymentProblem(payment.visitId);
          const finalized = await finalizeFinitePaymentAnalytics(event.id, payment.visitId);
          if (finalized !== null) { result.processed += finalized; continue; }
        }
      }
      // Unowned sandbox fixtures are harmless; no arbitrary Stripe event can create a payment.
      const updated = await db.stripeTestEvent.updateMany({ where: { id: event.id, processedAt: null }, data: { processedAt: new Date() } });
      result.processed += updated.count;
    } catch {
      result.failed += 1;
      // A poison event must not permanently starve newer owned events.
      const delayMs = Math.min(60 * 60_000, 30_000 * 2 ** Math.min(event.attempts ?? 0, 7));
      await db.stripeTestEvent.updateMany({ where: { id: event.id, processedAt: null }, data: { attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + delayMs) } });
    }
  }
  if (payments) {
    // Outbox delivery means the command was attempted, not that payment settled.
    // Recover asynchronous processing or a lost webhook from the persisted intent.
    const pending = await db.stripeTestPayment.findMany({ where: { stripeMode: stripeMode(), status: { in: ["pending", "failed", "requires_action"] }, OR:[{stripePaymentIntentId: { not: null }},{cashAmountCents:0,referralCreditCents:{gt:0}}] }, orderBy: { updatedAt: "asc" }, take, select: { visitId: true } });
    for (const [index, row] of pending.entries()) {
      if (late(index)) break;
      try { await chargeStripeTestVisit(row.visitId); await notifyStripeTestPaymentProblem(row.visitId); result.refreshed += 1; }
      catch { result.failed += 1; }
    }
  }
  if (transfers) {
    // A settled payment without a transfer is the durable payout queue. This
    // survives lost webhooks and a worker exiting after the charge commits.
    // Keep this separate from pending-charge recovery: settled visits must
    // never require another charge attempt to deliver their provider payout.
    const unpaid = await db.stripeTestPayment.findMany({
      where: {
        stripeMode: stripeMode(), status: { in: ["succeeded", "partially_refunded"] },
        stripeTransferId: null, stripePaymentIntentId: { not: null }, stripeChargeId: { not: null },
      },
      orderBy: [{ updatedAt: "asc" }, { visitId: "asc" }], take, select: { visitId: true },
    });
    for (const [index, row] of unpaid.entries()) {
      if (late(index)) break;
      try { await transferStripeTestPayment(row.visitId); result.refreshed += 1; }
      catch {
        result.failed += 1;
        // A claim, unavailable provider or uncertain transfer must not starve
        // other paid visits. Preserve its durable attempt/identity and retry
        // later through the same guarded, idempotent transfer operation.
        await db.stripeTestPayment.updateMany({
          where: { visitId: row.visitId, stripeMode: stripeMode(), stripeTransferId: null },
          data: { updatedAt: new Date() },
        });
      }
    }
  }
  return result;
}
