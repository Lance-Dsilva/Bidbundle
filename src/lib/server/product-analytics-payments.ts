import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { requireStripeRecordMode } from "@/lib/server/stripe-provenance";
import "server-only";
import { stripeLivemode, isStripeSecretKeyForMode } from "@/lib/server/stripe-mode";
import Stripe from "stripe";
import { paymentCashCents } from "@/lib/referral-credit-amounts";
import type { Prisma, RecurringCharge, StripeTestEvent, StripeTestPayment } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { analyticsConfig, enqueueProductEvent } from "@/lib/server/product-analytics";
import { productPropertiesSchema } from "@/lib/analytics/events";

type Store = Pick<Prisma.TransactionClient, "$queryRaw" | "stripeTestEvent" | "stripeTestPayment" |
  "stripeTestPaymentAttempt" | "serviceAgreement" | "hoaServiceRequest" | "productAnalyticsConsent" | "productAnalyticsEvent">;
type Source = { kind: "finite"; payment: StripeTestPayment } | { kind: "recurring"; payment: RecurringCharge };
const idOf = (value: string | { id: string } | null) => typeof value === "string" ? value : value?.id ?? null;
function outcome(eventType: string) {
  return eventType === "payment_intent.succeeded" ? "payment_succeeded" as const :
    eventType === "payment_intent.payment_failed" ? "payment_failed" as const : null;
}

/** One success and one failure milestone per economic payment, not per recovery
 * attempt. The inbox stores no historical attempt snapshot. A delayed failure
 * is conservatively omitted once the verified current intent has recovered;
 * it is never reclassified as success. Call while holding source financial locks. */
export async function enqueueVerifiedPaymentOutcome(tx: Store, event: StripeTestEvent, source: Source, intent: Stripe.PaymentIntent) {
  if (!analyticsConfig()) return false;
  const eventName = outcome(event.eventType);
  if (!eventName || event.accountId || event.processedAt) return false;
  const payment = source.payment;
  const economicId = source.kind === "finite" ? source.payment.visitId : source.payment.id;
  const payerId = source.kind === "finite" ? source.payment.residentUserId : source.payment.payerUserId;
  const metadataMatches = source.kind === "finite" ? intent.metadata?.bundleenVisitId === economicId : intent.metadata?.bundleenRecurringChargeId === economicId;
  if (!payment.stripePaymentIntentId || event.objectId !== payment.stripePaymentIntentId ||
    intent.id !== payment.stripePaymentIntentId || intent.livemode !== stripeLivemode() ||
    intent.amount !== paymentCashCents(payment) || intent.currency !== payment.currency || idOf(intent.customer) !== payment.customerId ||
    (payment.receiptEmail && intent.receipt_email !== payment.receiptEmail) || !metadataMatches) {
    throw new Error("Payment analytics processor ownership mismatch");
  }
  if (!payerId || payment.reconciliationHoldReason) return false;
  if (eventName === "payment_succeeded" && (intent.status !== "succeeded" ||
    !["succeeded", "partially_refunded", "refunded", "disputed"].includes(payment.status))) return false;
  if (eventName === "payment_failed" && (intent.status !== "requires_payment_method" || payment.status !== "failed" ||
    (source.kind === "recurring" && source.payment.paidAt))) return false;

  let requestId: string;
  if (source.kind === "finite") requestId = source.payment.requestId;
  else {
    const agreement = await tx.serviceAgreement.findUnique({ where: { id: payment.agreementId }, select: { requestId: true, communityId: true } });
    if (!agreement || agreement.communityId !== payment.communityId) return false;
    requestId = agreement.requestId;
  }
  const request = await tx.hoaServiceRequest.findUnique({ where: { id: requestId }, select: { id: true, communityId: true, category: true } });
  if (!request || request.id !== requestId || request.communityId !== payment.communityId) return false;
  // Signed platform events retain the earliest known outcome time even after
  // revocation deletes an undelivered analytics row. Later duplicate event IDs
  // cannot move an old economic milestone into a newer consent epoch.
  const first = await tx.stripeTestEvent.findFirst({
    where: { objectId: payment.stripePaymentIntentId, accountId: null, eventType: event.eventType },
    orderBy: [{ occurredAt: "asc" }, { id: "asc" }], select: { stripeMode: true, occurredAt: true },
  });
    if (first) requireStripeRecordMode(first);
  if (!first?.occurredAt) return false;
  const category = productPropertiesSchema.shape.category.safeParse(request.category);
  return enqueueProductEvent(tx, { userId: payerId, event: eventName,
    eventId: `${source.kind}:${economicId}:${eventName}`, occurredAt: first.occurredAt,
    properties: { requestId, communityId: payment.communityId, role: "homeowner", ...(category.success ? { category: category.data } : {}) } });
}

/** Financial reconciliation/notifications have already succeeded. Finalizing
 * this nonfinancial inbox step cannot create/confirm/refund a payment. If its
 * enqueue fails, the processed marker rolls back and the same inbox retries. */
export async function finalizeFinitePaymentAnalytics(eventId: string, visitId: string): Promise<number | null> {
  if (!analyticsConfig()) return null; // Preserve the disabled worker's original path.
  const key = process.env.STRIPE_SECRET_KEY;
  if (!stripeFeatureEnabled("PAYMENTS") || !isStripeSecretKeyForMode(key)) {
    throw new Error("Payment analytics sandbox verification unavailable");
  }
  const stripe = new Stripe(key, { timeout: 8000, maxNetworkRetries: 0 });
  return db.$transaction(async tx => {
    // Same source-before-event order as financial/refund reconciliation.
    await tx.$queryRaw`SELECT "id" FROM "ServiceVisit" WHERE "id"=${visitId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "visitId" FROM "StripeTestPayment" WHERE "visitId"=${visitId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "StripeTestEvent" WHERE "id"=${eventId} FOR UPDATE`;
    const event = await tx.stripeTestEvent.findUniqueOrThrow({ where: { id: eventId } });
    if (event) requireStripeRecordMode(event);
    if (event.processedAt) return 0;
    const payment = await tx.stripeTestPayment.findUniqueOrThrow({ where: { visitId } });
    if (payment) requireStripeRecordMode(payment);
    if (event.accountId || event.objectId !== payment.stripePaymentIntentId) throw new Error("Payment analytics event ownership mismatch");
    if (outcome(event.eventType)) {
      const intent = await stripe.paymentIntents.retrieve(payment.stripePaymentIntentId!);
      const methods = await tx.stripeTestPaymentAttempt.findMany({ where: { visitId }, select: { paymentMethodId: true } });
      if (intent.payment_method !== payment.paymentMethodId &&
        !methods.some(row => row.paymentMethodId === intent.payment_method) &&
        !(intent.payment_method === null && intent.status === "requires_payment_method")) {
        throw new Error("Payment analytics saved method mismatch");
      }
      await enqueueVerifiedPaymentOutcome(tx, event, { kind: "finite", payment }, intent);
    }
    return (await tx.stripeTestEvent.updateMany({ where: { id: eventId, processedAt: null }, data: { processedAt: new Date() } })).count;
  }, { timeout: 20000 });
}
