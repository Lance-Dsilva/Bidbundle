-- A first-payment marker alone is insufficient if its source later needs review.
CREATE FUNCTION guard_referral_reward_reconciliation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.status='pending' AND NEW.status IN ('earned','applied') THEN
  IF NEW."sourceKind"='visit' AND NOT EXISTS (SELECT 1 FROM "StripeTestPayment" p WHERE p."visitId"=NEW."sourceId" AND p.status='succeeded' AND p."amountRefundedCents"=0 AND p."reconciliationHoldReason" IS NULL AND p."observedChargeRefundedCents"=0) THEN RAISE EXCEPTION 'Referral reward requires reconciled source'; END IF;
  IF NEW."sourceKind"='recurring' AND NOT EXISTS (SELECT 1 FROM "RecurringCharge" p WHERE p.id=NEW."sourceId" AND p.status='succeeded' AND p."refundedCents"=0 AND p."reconciliationHoldReason" IS NULL AND p."observedRefundedCents"=0) THEN RAISE EXCEPTION 'Referral reward requires reconciled source'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER referral_reward_reconciliation BEFORE UPDATE ON "ReferralCredit" FOR EACH ROW EXECUTE FUNCTION guard_referral_reward_reconciliation();
