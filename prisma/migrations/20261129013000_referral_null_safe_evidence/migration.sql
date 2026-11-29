ALTER TABLE "RecurringCharge" DROP CONSTRAINT recurring_charge_state;
ALTER TABLE "RecurringChargeRefund" DROP CONSTRAINT recurring_refund_state;
ALTER TABLE "RecurringCharge" ADD CONSTRAINT recurring_charge_state CHECK (
 status IN('pending','processing','succeeded','failed','requires_action','partially_refunded','refunded','disputed','canceled') AND
 (status NOT IN('succeeded','partially_refunded','refunded') OR (("stripePaymentIntentId" IS NOT NULL AND "stripeChargeId" IS NOT NULL OR ("cashAmountCents"=0 AND "creditSettledAt" IS NOT NULL AND "stripeTransferId" IS NOT NULL) IS TRUE) AND "paidAt" IS NOT NULL)) AND
 ("stripeChargeId" IS NULL OR "stripePaymentIntentId" IS NOT NULL) AND "providerReversedCents">=0 AND "observedRefundedCents">=0 AND "observedReversedCents">=0 AND
 ("transferAmountCents" IS NULL OR "providerReversedCents"<="transferAmountCents") AND
 ("amountCents">=50 OR "reconciliationHoldReason" IS NOT NULL)
);
ALTER TABLE "RecurringChargeRefund" ADD CONSTRAINT recurring_refund_state CHECK (
 reason IN('service_quality','duplicate','requested_by_customer') AND status IN('pending','reversal_pending','succeeded','reconciliation_required') AND
 "amountCents">0 AND "previousLineRefundCents">=0 AND "providerDebitCents">=0 AND "hoaDebitCents">=0 AND "providerReversalCents" BETWEEN 0 AND "providerDebitCents" AND
 (status NOT IN('reversal_pending','succeeded') OR (("stripeRefundId" IS NOT NULL AND "refundAttemptedAt" IS NOT NULL) OR ("cashAmountCents"=0 AND "creditRefundedAt" IS NOT NULL) IS TRUE)) AND
 (status<>'succeeded' OR "providerReversalCents"=0 OR ("stripeReversalId" IS NOT NULL AND "reversalAttemptedAt" IS NOT NULL))
);


ALTER TABLE "StripeTestPayment" ADD CONSTRAINT referral_settlement_evidence CHECK ("creditSettledAt" IS NULL OR ("cashAmountCents"=0 AND "referralCreditCents"="amountCents" AND "stripeTransferId" IS NOT NULL AND "stripePaymentIntentId" IS NULL AND "stripeChargeId" IS NULL) IS TRUE);

ALTER TABLE "RecurringCharge" ADD CONSTRAINT referral_settlement_evidence CHECK ("creditSettledAt" IS NULL OR ("cashAmountCents"=0 AND "referralCreditCents"="amountCents" AND "stripeTransferId" IS NOT NULL AND "stripePaymentIntentId" IS NULL AND "stripeChargeId" IS NULL) IS TRUE);

ALTER TABLE "StripeTestRefund" ADD CONSTRAINT referral_refund_evidence CHECK ("creditRefundedAt" IS NULL OR ("cashAmountCents"=0 AND "creditAmountCents"="amountCents" AND "stripeRefundId" IS NULL) IS TRUE);

ALTER TABLE "RecurringChargeRefund" ADD CONSTRAINT referral_refund_evidence CHECK ("creditRefundedAt" IS NULL OR ("cashAmountCents"=0 AND "creditAmountCents"="amountCents" AND "stripeRefundId" IS NULL) IS TRUE);
