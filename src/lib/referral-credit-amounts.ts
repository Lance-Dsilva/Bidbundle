/** Integer-only referral allocation; service entitlements always use grossCents. */
function cents(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Invalid cents amount.");
}
/**
 * maxCreditCents limits what credit may pay for. Since #137 the charge paths
 * pass the Bundleen fee, so credit never reduces the provider's price.
 */
export function referralChargeAmounts(grossCents: number, availableCents: number, maxCreditCents = grossCents) {
  cents(grossCents); cents(availableCents); cents(maxCreditCents);
  if (grossCents < 50) throw new Error("Service amount requires billing review.");
  const usable = Math.min(availableCents, maxCreditCents);
  // Cover the whole service when possible. Otherwise preserve Stripe's minimum
  // by retaining unused credit in the resident's balance, never charging extra.
  const creditCents = usable >= grossCents ? grossCents : Math.min(usable, grossCents - 50);
  return { grossCents, creditCents, cashCents: grossCents - creditCents };
}
export function referralRefundAmounts(grossCents: number, creditCents: number, refundedGrossCents: number) {
  cents(grossCents); cents(creditCents); cents(refundedGrossCents);
  if (grossCents === 0 || creditCents > grossCents || refundedGrossCents > grossCents) throw new Error("Invalid refund allocation.");
  // Cumulative allocation prevents repeated small refunds from exploiting rounding.
  const restoredCreditCents = Number(BigInt(creditCents) * BigInt(refundedGrossCents) / BigInt(grossCents));
  return { restoredCreditCents, refundedCashCents: refundedGrossCents - restoredCreditCents };
}
export function paymentCashCents(payment: { amountCents: number; cashAmountCents?: number | null }) {
  return payment.cashAmountCents ?? payment.amountCents;
}
export function paymentRefundedCashCents(payment: { amountCents: number; referralCreditCents?: number; amountRefundedCents?: number; refundedCents?: number }) {
  return referralRefundAmounts(payment.amountCents,payment.referralCreditCents ?? 0,payment.amountRefundedCents ?? payment.refundedCents ?? 0).refundedCashCents;
}
/** Null when Bundleen's own balance funds the transfer: a referral credit, or a provider paid before the resident paid. */
export function providerTransferSource(payment: { referralCreditCents?: number; stripeChargeId: string | null; providerAdvancedAt?: Date | null }) {
  return (payment.referralCreditCents ?? 0)>0 || payment.providerAdvancedAt ? null : payment.stripeChargeId;
}
