import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { requireStripeRecordMode } from "@/lib/server/stripe-provenance";
import { customerField, accountField, payoutField } from "@/lib/server/stripe-provenance";
import { requireSandboxStripeStorage } from "@/lib/server/stripe-storage-guard";
import { referralPaymentChargeHold } from "@/lib/server/referral-payment-evidence";
import { reserveReferralCredit, recordReferralPaymentSuccess } from "@/lib/server/referral-credits";
import { paymentCashCents } from "@/lib/referral-credit-amounts";
import { z } from "zod";
import { readEnrollmentAuthorization } from "@/lib/server/enrollment-authorization";
import "server-only";
import { stripeLivemode, isStripeSecretKeyForMode } from "@/lib/server/stripe-mode";
import Stripe from "stripe";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { visitChargeAmounts } from "@/lib/fee-on-top-amounts";
import { withFeeReview } from "@/lib/server/charge-fee-config";
import { visitConsentFeeConfig } from "@/lib/server/visit-billing-consent";
import { MAX_HOA_SHARE_BPS } from "@/lib/fee-on-top-amounts";


function client() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!stripeFeatureEnabled("PAYMENTS") || !isStripeSecretKeyForMode(key)) throw new HoaWorkflowError("Charges are unavailable.", 503);
  return new Stripe(key, { timeout: 8000, maxNetworkRetries: 0 });
}

/** No Stripe call: lock and snapshot exactly one eligible completed visit. */
export async function prepareStripeTestPayment(visitId: string) {
  requireSandboxStripeStorage();
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "ServiceVisit" WHERE "id" = ${visitId} FOR UPDATE`;
    const existing = await tx.stripeTestPayment.findUnique({ where: { visitId } });
    if (existing) requireStripeRecordMode(existing);
    if (existing) return existing;
    const visit = await tx.serviceVisit.findUnique({ where: { id: visitId }, include: {
      occurrence: { include: { agreement: { include: { request: true, community: true, provider: { include: { providerProfile: true } } } } } },
    } });
    if (!visit || visit.recurringSubscriptionId || visit.redoOfVisitId || visit.status !== "completed" || !visit.completedAt || !visit.unitId || !visit.billingPayerUserId) throw new HoaWorkflowError("No completed billable visit was found.", 409);
    const agreement = visit.occurrence.agreement;
    requireStripeRecordMode(agreement);
    requireStripeRecordMode(agreement.request);
    if (agreement.request.kind !== "optional_group" || agreement.community.type !== "hoa" ||
        ["cancelled", "failed"].includes(agreement.request.status) || agreement.status === "cancelled" ||
        agreement.lockedHomeCount < (agreement.request.minHomes ?? 1)) throw new HoaWorkflowError("This request is not eligible for payment.", 409);
    // Subminimum USD allocations require an explicit aggregation policy, never silently overcharge them.
    if (agreement.currency !== "usd" || visit.allocatedVisitCents === null || visit.allocatedVisitCents < 50) throw new HoaWorkflowError("This visit requires billing review before charging.", 409);
    const provider = agreement.provider;
    if (provider.role !== "provider" || provider.providerProfile?.accountStatus !== "active" ||
        provider.providerProfile[payoutField()] !== "active" || !provider.providerProfile[accountField()]) throw new HoaWorkflowError("The provider must finish payout setup before charging.", 409);
    const key = { agreementId: agreement.id, payerUserId: visit.billingPayerUserId, unitId: visit.unitId };
    await lockConsent(tx, key);
    const exactConsent = await tx.visitBillingConsent.findUnique({ where: { agreementId_payerUserId_unitId: key }, include: { testCard: true } });
    if (exactConsent) requireStripeRecordMode(exactConsent);
    const enrollment = agreement.request.stripeTestEnrollmentRequired ? await readEnrollmentAuthorization(tx, agreement.id, key.payerUserId, key.unitId) : null;
    const consent = enrollment ? { termsToken: enrollment.termsToken, acceptedAt: enrollment.acceptedAt, testCard: enrollment.card } : exactConsent;
    if (!consent?.testCard || !(enrollment ? enrollment.feeConfig : exactConsent && visitConsentFeeConfig(exactConsent.termsVersion)) || consent.acceptedAt > visit.completedAt || consent.testCard.verifiedAt > visit.completedAt ||
        (agreement.request.stripeTestEnrollmentRequired && !enrollment)) throw new HoaWorkflowError("The resident must accept prices and save a card before service completion.", 409);
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id"=${visit.billingPayerUserId} FOR SHARE`;
    const payer = await tx.user.findUnique({ where: { id: visit.billingPayerUserId }, select: { stripeTestCustomerId: true, stripeLiveCustomerId: true, email: true, isVerified: true } });
    if (payer?.[customerField()] !== consent.testCard.customerId) throw new HoaWorkflowError("The saved card customer has changed.", 409);
    const receiptEmail = payer?.email.trim().toLowerCase();
    if (!payer?.isVerified || !z.string().email().max(254).safeParse(receiptEmail).success) throw new HoaWorkflowError("The original payer must verify their account email before payment.", 409);
    await tx.$queryRaw`SELECT "id" FROM "Community" WHERE "id"=${agreement.communityId} FOR UPDATE`;
    const shareCommunity = await tx.community.findUniqueOrThrow({ where: { id: agreement.communityId } });
    const rate = shareCommunity.hoaRevenueShareBps;
    if (stripeLivemode() && rate !== 0) throw new HoaWorkflowError("HOA revenue sharing is not available for live payments.", 409);
    // Resident pays provider price + Bundleen fee; the provider is paid its full price (#137).
    if (rate > MAX_HOA_SHARE_BPS) throw new HoaWorkflowError("This community's HOA share is above the 2% cap. Lower it before charging.", 409);
    // The fee settings the resident accepted, saved in their consent terms.
    const feeConfig = (enrollment ? enrollment.feeConfig : visitConsentFeeConfig(exactConsent!.termsVersion))!;
    const split = withFeeReview(() => visitChargeAmounts(visit.allocatedVisitCents!, feeConfig, rate));
    const count = agreement.request.totalOccurrences;
    const capAllocation = enrollment && count > 0 ? Math.floor(enrollment.maximumCents / count) + (visit.occurrence.sequence <= enrollment.maximumCents % count ? 1 : 0) : visit.allocatedVisitCents;
    // Savings compare the provider's price with the guaranteed price; the fee is separate.
    const providerAccountId = provider.providerProfile[accountField()];
    if (!providerAccountId) throw new HoaWorkflowError("The provider must finish payout setup before charging.", 409);
    const residentSavingsCents = Math.max(0, capAllocation - split.providerAmountCents);
    // Referral credit may only reduce Bundleen's fee, never the provider's price (#137).
    const referral = stripeLivemode() ? null : await reserveReferralCredit(tx, {kind:"visit",id:visitId}, visit.billingPayerUserId, agreement.communityId, split.amountCents, split.platformFeeCents);
    return tx.stripeTestPayment.create({ data: {
      ...(referral ? {cashAmountCents:referral.cashCents,referralCreditCents:referral.creditCents} : {}),
      visitId, receiptEmail, enrollmentAuthorizationId: enrollment?.id ?? null, requestId: agreement.requestId, agreementId: agreement.id, communityId: agreement.communityId,
      residentUserId: visit.billingPayerUserId, providerUserId: agreement.providerUserId, unitId: visit.unitId,
      customerId: consent.testCard.customerId, paymentMethodId: consent.testCard.paymentMethodId,
      providerAccountId, termsToken: consent.termsToken,
      amountCents: split.amountCents, platformFeeCents: split.platformFeeCents, hoaShareCents: split.hoaShareCents, hoaRevenueShareBps: rate, residentSavingsCents,
      providerAmountCents: split.providerAmountCents, currency: "usd",
    } });
  });
}
async function lockConsent(tx: Prisma.TransactionClient, key: { agreementId: string; payerUserId: string; unitId: string }) {
  await tx.$queryRaw`SELECT "agreementId" FROM "VisitBillingConsent" WHERE "agreementId" = ${key.agreementId} AND "payerUserId" = ${key.payerUserId} AND "unitId" = ${key.unitId} FOR SHARE`;
}

/** Create without confirmation, persist the intent identity, then confirm that same intent only. */
export async function chargeStripeTestVisit(visitId: string) {
  requireSandboxStripeStorage();
  const stripe = client();
  let payment = await prepareStripeTestPayment(visitId);
  if (payment.reconciliationHoldReason) throw new HoaWorkflowError("Payment requires financial reconciliation.", 409);
  if (["succeeded", "refunded", "partially_refunded", "disputed"].includes(payment.status)) return;
  if (paymentCashCents(payment) === 0) {
    // No fake PaymentIntent: a real platform-funded transfer settles this source.
    const { transferStripeTestPayment } = await import("@/lib/server/stripe-test-transfers");
    await transferStripeTestPayment(visitId);
    return;
  }
  if (!payment.stripePaymentIntentId) {
    const intent = await stripe.paymentIntents.create({
      ...(payment.receiptEmail ? { receipt_email: payment.receiptEmail } : {}),
      amount: paymentCashCents(payment), currency: payment.currency, customer: payment.customerId,
      payment_method: payment.paymentMethodId, allowed_payment_method_types: ["card"],
      transfer_group: `request_${payment.requestId}`,
      metadata: { bundleenVisitId: visitId },
      // Deliberately no confirm:true. A network/DB failure cannot lose an already charged intent.
    }, { idempotencyKey: `create_visit_${visitId}` });
    if (intent.livemode !== stripeLivemode() || intent.status !== "requires_confirmation") throw new HoaWorkflowError("Unexpected payment state.", 409);
    await db.stripeTestPayment.updateMany({ where: { visitId, stripePaymentIntentId: null }, data: { stripePaymentIntentId: intent.id } });
    payment = await db.stripeTestPayment.findUniqueOrThrow({ where: { visitId } });
  }
  // Serialize confirmation against retries and consent deletion. All confirmation retries
  // use the persisted intent, never a new charge identity after Stripe's key retention expires.
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "ServiceVisit" WHERE "id" = ${visitId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "visitId" FROM "StripeTestPayment" WHERE "visitId" = ${visitId} FOR UPDATE`;
    const current = await tx.stripeTestPayment.findUniqueOrThrow({ where: { visitId } });
    if (current) requireStripeRecordMode(current);
    if (current.reconciliationHoldReason) throw new HoaWorkflowError("Payment requires financial reconciliation.", 409);
    if (["refunded", "partially_refunded", "disputed"].includes(current.status)) return;
    if (!current.stripePaymentIntentId) throw new HoaWorkflowError("Missing payment identity.", 409);
    const attempts = await tx.stripeTestPaymentAttempt.findMany({ where: { visitId }, orderBy: { sequence: "desc" } });
    const recovery = attempts[0];
    const intent = await stripe.paymentIntents.retrieve(current.stripePaymentIntentId);
    if (intent.livemode !== stripeLivemode() || intent.amount !== paymentCashCents(current) || intent.currency !== current.currency ||
        (current.receiptEmail && intent.receipt_email !== current.receiptEmail) || intent.customer !== current.customerId || intent.metadata.bundleenVisitId !== visitId || (intent.payment_method !== current.paymentMethodId && !attempts.some(attempt => attempt.paymentMethodId === intent.payment_method) && !(intent.payment_method === null && intent.status === "requires_payment_method"))) throw new HoaWorkflowError("Payment identity does not match.", 409);
    if (intent.status === "succeeded") {
      const hold=await referralPaymentChargeHold(stripe,intent,current);
      await tx.stripeTestPayment.update({ where: { visitId }, data: { status: "succeeded", stripeChargeId: typeof intent.latest_charge === "string" ? intent.latest_charge : intent.latest_charge?.id ?? null, failureCode: null,...(hold?{reconciliationHoldReason:hold}: {}) } });
      if (!stripeLivemode()) await recordReferralPaymentSuccess(tx,{kind:"visit",id:visitId});
      return;
    }
    const unattemptedRecovery = recovery && current.lastRecoveryAttemptId !== recovery.id;
    if (!((intent.status === "requires_confirmation" && (!recovery || unattemptedRecovery)) ||
        (intent.status === "requires_payment_method" && unattemptedRecovery))) {
      await tx.stripeTestPayment.update({ where: { visitId }, data: { status: intent.status === "requires_action" ? "requires_action" : intent.status === "requires_payment_method" || intent.status === "canceled" ? "failed" : "pending", failureCode: intent.last_payment_error?.code ?? null } });
      return;
    }
    const consentKey = { agreementId: current.agreementId, payerUserId: current.residentUserId, unitId: current.unitId };
    await lockConsent(tx, consentKey);
    const exactConsent = await tx.visitBillingConsent.findUnique({ where: { agreementId_payerUserId_unitId: consentKey }, include: { testCard: true } });
    if (exactConsent) requireStripeRecordMode(exactConsent);
    // Amounts are frozen on the payment row; accept the terms it was created under.
    const enrollment = current.enrollmentAuthorizationId ? await readEnrollmentAuthorization(tx, current.agreementId, current.residentUserId, current.unitId, { existingPayment: true }) : null;
    const consent = enrollment ? { termsToken: enrollment.termsToken, testCard: enrollment.card } : exactConsent;
    if (current.enrollmentAuthorizationId && enrollment?.id !== current.enrollmentAuthorizationId) throw new HoaWorkflowError("Payment enrollment authorization changed.", 409);
    if (!recovery && (consent?.termsToken !== current.termsToken || consent.testCard?.customerId !== current.customerId || consent.testCard.paymentMethodId !== current.paymentMethodId)) throw new HoaWorkflowError("Payment consent or card has changed. Billing review required.", 409);
    await tx.$queryRaw`SELECT visit."id" FROM "ServiceVisit" visit
      JOIN "ServiceOccurrence" occurrence ON occurrence."id" = visit."occurrenceId"
      JOIN "ServiceAgreement" agreement ON agreement."id" = occurrence."agreementId"
      JOIN "HoaServiceRequest" request ON request."id" = agreement."requestId"
      WHERE visit."id" = ${visitId} FOR SHARE OF visit, agreement, request`;
    const visit = await tx.serviceVisit.findUnique({ where: { id: visitId }, include: { occurrence: { include: { agreement: { include: { request: true } } } } } });
    if (!visit || visit.recurringSubscriptionId || visit.redoOfVisitId || visit.status !== "completed" || visit.occurrence.agreement.status === "cancelled" ||
        ["cancelled", "failed"].includes(visit.occurrence.agreement.request.status)) throw new HoaWorkflowError("The service is no longer eligible for payment.", 409);
    await tx.$queryRaw`SELECT provider."id" FROM "User" provider JOIN "ProviderProfile" profile ON profile."userId" = provider."id"
      WHERE provider."id" = ${current.providerUserId} FOR SHARE OF provider, profile`;
    const provider = await tx.user.findUnique({ where: { id: current.providerUserId }, include: { providerProfile: true } });
    if (provider?.role !== "provider" || provider.providerProfile?.accountStatus !== "active" ||
        provider.providerProfile[accountField()] !== current.providerAccountId || provider.providerProfile[payoutField()] !== "active") {
      throw new HoaWorkflowError("Provider payout eligibility changed. Billing review required.", 409);
    }
    // Success/failure state is reconciled from Stripe's persisted intent on a later retry/event.
    // If confirmation succeeds but the DB transaction times out, it cannot charge a second intent.
    let confirmed: Stripe.PaymentIntent;
    try {
      confirmed = await stripe.paymentIntents.confirm(current.stripePaymentIntentId,
        { off_session: true, ...(recovery ? { payment_method: recovery.paymentMethodId } : {}) },
        { idempotencyKey: recovery ? `recover_visit_${visitId}_${recovery.id}` : `charge_visit_${visitId}` });
    } catch (error) {
      if (!(error instanceof Stripe.errors.StripeCardError)) throw error;
      // Card declines/authentication-required are durable payment outcomes, not
      // transaction failures. Re-read the same intent instead of trusting errors.
      confirmed = await stripe.paymentIntents.retrieve(current.stripePaymentIntentId);
    }
      if (confirmed.livemode !== stripeLivemode() || confirmed.id !== current.stripePaymentIntentId || confirmed.amount !== paymentCashCents(current) ||
          confirmed.currency !== current.currency || (current.receiptEmail && confirmed.receipt_email !== current.receiptEmail) || confirmed.customer !== current.customerId || confirmed.metadata.bundleenVisitId !== visitId ||
          (confirmed.payment_method !== (recovery?.paymentMethodId ?? current.paymentMethodId) && !(confirmed.payment_method === null && confirmed.status === "requires_payment_method"))) throw new HoaWorkflowError("Payment identity does not match.", 409);
    const hold=confirmed.status==="succeeded"?await referralPaymentChargeHold(stripe,confirmed,current):null;
    await tx.stripeTestPayment.update({ where: { visitId }, data: {
      ...(hold?{reconciliationHoldReason:hold}:{}),
      status: confirmed.status === "succeeded" ? "succeeded" : confirmed.status === "requires_action" ? "requires_action" : confirmed.status === "requires_payment_method" || confirmed.status === "canceled" ? "failed" : "pending",
      failureCode: confirmed.last_payment_error?.code ?? null,
      ...(recovery ? { lastRecoveryAttemptId: recovery.id } : {}),
      stripeChargeId: typeof confirmed.latest_charge === "string" ? confirmed.latest_charge : confirmed.latest_charge?.id ?? null,
    } });
    if (confirmed.status === "succeeded") if (!stripeLivemode()) await recordReferralPaymentSuccess(tx,{kind:"visit",id:visitId});
  }, { timeout: 25000 });
}
