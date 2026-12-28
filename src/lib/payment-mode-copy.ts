/**
 * Wording for the per-visit payment flow (#43), which runs in Stripe test or
 * live mode (#116). Test mode keeps its explicit "no real payment" warnings;
 * live mode must never say a real charge is a test. Recurring plans use
 * this wording too (#56). The HOA revenue share and the $1 trial stay test-only.
 */
export type PaymentMode = "test" | "live";

/** The browser's view of the mode; must match STRIPE_MODE on the server. */
export function publicPaymentMode(): PaymentMode {
  return process.env.NEXT_PUBLIC_STRIPE_MODE === "live" ? "live" : "test";
}

export function paymentCopy(mode: PaymentMode) {
  const live = mode === "live";
  return {
    card: live ? "card" : "test card",
    residentBillingNote: live
      ? "Live payments: your saved card is charged after each completed visit, less any neighbor credit."
      : "Sandbox testing only. Use a Stripe test card. No real payment is collected.",
    recurringBillingNote: live
      ? "Live payments: Bundleen charges your saved card for completed service."
      : "Sandbox testing: use a Stripe test card.",
    visitPaymentHeading: live ? "Review your payment" : "Review your test payment",
    visitPaymentNote: live
      ? "This is a real payment. It belongs to the original payer for the completed visit."
      : "Sandbox only. No real payment is collected. This payment belongs to the original payer for the completed visit.",
    providerActivityLabel: live ? "Payment activity" : "Sandbox payment activity",
    providerActivityHeading: live ? "Payment activity" : "Test payment activity",
    providerActivityNote: live
      ? "Live payments. Transfers go to your connected Stripe account, and Stripe pays them out to your bank on its schedule. Pending transfers may be held for review."
      : "Sandbox only. No real payment is collected. Transfers reach your test Stripe account; they are not bank payouts. Pending transfers may be held for review.",
    providerHistoryLink: live ? "View payment history" : "View test payment history",
    providerHistoryHeading: live ? "Payment history" : "Test payment history",
    providerHistoryNote: live
      ? "Live payments. Transfers move money to your connected Stripe account, and Stripe pays it out to your bank on its schedule. Refunds and transfer reversals can settle separately."
      : "Sandbox only. No real payment is collected. Transfers are movements to your test Stripe account, not deposits into a bank account. Refunds and transfer reversals can settle separately.",
    adminPaymentsHeading: live ? "Payments and refunds" : "Test payments and refunds",
    adminPaymentsNote: live ? "Live mode: these are real payments." : "Sandbox only. No real payment is collected.",
    payoutSetupHeading: live ? "Payout setup" : "Test payout setup",
    payoutSetupNote: live
      ? "Connect a Stripe account to receive payment for completed visits. Stripe pays out to your bank."
      : "Sandbox only. This does not enable real payments.",
    payoutsActive: live ? "Payouts active" : "Sandbox payouts active",
    payoutSetupStart: live ? "Set up payouts" : "Set up test payouts",
    refundNote: live ? "This refund returns real money to the original payer; any neighbor credit is restored separately." : "Sandbox refund only. No real money is moved.",
    cardSaved: live ? "Card saved" : "Test card saved",
    cardUnavailable: live ? "Card setup is not available yet." : "Sandbox card setup is not available yet.",
    continueToCard: live ? "Continue to card details" : "Continue to test card",
    paymentSucceeded: live ? "Your payment succeeded." : "Your test payment succeeded.",
    payoutRegionNote: live ? "Payouts currently support US-based businesses." : "This sandbox setup currently supports US-based businesses.",
    historyLabel: live ? "Payment history" : "Test payment history",
    historyEmpty: live ? "No payments recorded yet." : "No test payments recorded.",
    receiptLink: live ? "View Stripe receipt" : "View Stripe test receipt",
    adminRefundConfirm: live
      ? "I confirm this refund of real money and its matching provider transfer reversal."
      : "I confirm this sandbox refund and its matching provider transfer reversal.",
    adminRefundButton: live ? "Request refund" : "Request test refund",
    chargeNoun: live ? "charge" : "test charge",
    paymentNoun: live ? "payment" : "test payment",
  };
}

export type PaymentCopy = ReturnType<typeof paymentCopy>;
