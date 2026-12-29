-- Bundleen pays a provider for completed visits when the resident has not paid
-- (owner decision: within 45 days after the service month). Additive: one empty
-- column and one new branch in the charge guard. Nothing moves money until the
-- recurring switches are on.
ALTER TABLE "RecurringCharge" ADD COLUMN "providerAdvancedAt" TIMESTAMP(3);

-- The current guard body; only the "providerAdvancedAt" lines are new.
CREATE OR REPLACE FUNCTION public.recurring_charge_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; s "RecurringSubscription"; b "RecurringMonthlyBill"; v "ServiceVisit"; c "Community"; pp "ProviderProfile"; visit_id text; zone text;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Recurring charge audit cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  PERFORM id FROM "Community" WHERE id=NEW."communityId" FOR UPDATE;
  IF (to_jsonb(NEW)-ARRAY['status','failureCode','reconciliationHoldReason','stripePaymentIntentId','stripeChargeId','createAttemptedAt','confirmAttemptedAt','lastRecoveryAttemptId','stripeTransferId','transferAttemptedAt','providerAdvancedAt','transferAmountCents','transferBaseProviderDebitCents','refundedCents','providerReversedCents','observedRefundedCents','observedReversedCents','paidAt','creditSettledAt','updatedAt']) IS DISTINCT FROM
     (to_jsonb(OLD)-ARRAY['status','failureCode','reconciliationHoldReason','stripePaymentIntentId','stripeChargeId','createAttemptedAt','confirmAttemptedAt','lastRecoveryAttemptId','stripeTransferId','transferAttemptedAt','providerAdvancedAt','transferAmountCents','transferBaseProviderDebitCents','refundedCents','providerReversedCents','observedRefundedCents','observedReversedCents','paidAt','creditSettledAt','updatedAt']) THEN RAISE EXCEPTION 'Recurring charge identity is immutable'; END IF;
  IF (OLD."stripePaymentIntentId" IS NOT NULL AND NEW."stripePaymentIntentId" IS DISTINCT FROM OLD."stripePaymentIntentId") OR (OLD."stripeChargeId" IS NOT NULL AND NEW."stripeChargeId" IS DISTINCT FROM OLD."stripeChargeId") OR (OLD."stripeTransferId" IS NOT NULL AND NEW."stripeTransferId" IS DISTINCT FROM OLD."stripeTransferId") OR (OLD."createAttemptedAt" IS NOT NULL AND NEW."createAttemptedAt" IS DISTINCT FROM OLD."createAttemptedAt") OR (OLD."confirmAttemptedAt" IS NOT NULL AND NEW."confirmAttemptedAt" IS DISTINCT FROM OLD."confirmAttemptedAt") OR (OLD."transferAttemptedAt" IS NOT NULL AND (NEW."transferAttemptedAt",NEW."transferAmountCents",NEW."transferBaseProviderDebitCents") IS DISTINCT FROM (OLD."transferAttemptedAt",OLD."transferAmountCents",OLD."transferBaseProviderDebitCents")) THEN RAISE EXCEPTION 'Recurring operation identity is immutable'; END IF;
  IF NEW."providerAdvancedAt" IS DISTINCT FROM OLD."providerAdvancedAt" AND (OLD."providerAdvancedAt" IS NOT NULL OR OLD."transferAttemptedAt" IS NOT NULL OR NEW."transferAttemptedAt" IS NULL) THEN RAISE EXCEPTION 'A provider advance is recorded once, with its transfer'; END IF;
  IF OLD."paidAt" IS NOT NULL AND NEW."paidAt" IS DISTINCT FROM OLD."paidAt" THEN RAISE EXCEPTION 'Recurring paid timestamp is immutable'; END IF;
  IF NEW."refundedCents"<OLD."refundedCents" OR NEW."providerReversedCents"<OLD."providerReversedCents" THEN RAISE EXCEPTION 'Recurring financial totals cannot decrease'; END IF;
  IF NEW."transferAttemptedAt" IS NOT NULL AND OLD."transferAttemptedAt" IS NULL THEN
   IF NEW."providerAdvancedAt" IS NOT NULL THEN
    -- Bundleen pays the provider from its own balance: unpaid 40 days after the service month.
    SELECT timezone INTO zone FROM "RecurringPlan" WHERE id=NEW."planId";
    IF NEW.status NOT IN('pending','failed','requires_action','canceled') OR NEW."paidAt" IS NOT NULL OR coalesce(NEW."cashAmountCents",NEW."amountCents")=0 OR (clock_timestamp() AT TIME ZONE zone)::date<((NEW."localMonth"||'-01')::date+interval '1 month')::date+40 THEN RAISE EXCEPTION 'Provider advance is not due'; END IF;
    NEW."providerAdvancedAt":=clock_timestamp();
   END IF;
   IF (NEW."providerAdvancedAt" IS NULL AND (NEW."cashAmountCents"=0 AND NEW."referralCreditCents"=NEW."amountCents" AND NEW.status='pending') IS NOT TRUE AND (NEW.status NOT IN('succeeded','partially_refunded') OR NEW."stripeChargeId" IS NULL)) OR NEW."reconciliationHoldReason" IS NOT NULL OR
    EXISTS(SELECT 1 FROM "RecurringChargeRefund" WHERE "chargeId"=NEW.id AND status<>'succeeded') OR
    EXISTS(SELECT 1 FROM "ServiceQualityClaim" q JOIN "RecurringChargeLine" l ON l."visitId"=q."visitId" WHERE l."chargeId"=NEW.id AND q.resolution IN('reported','redo_pending','refund_pending')) THEN RAISE EXCEPTION 'Recurring transfer is held'; END IF;
   IF NEW."transferAmountCents" IS NULL OR NEW."transferBaseProviderDebitCents" IS NULL OR NEW."transferAmountCents" IS DISTINCT FROM (SELECT sum("providerCents"-floor("providerCents"::numeric*"refundedCents"/"grossCents"))::integer FROM "RecurringChargeLine" WHERE "chargeId"=NEW.id) OR NEW."transferBaseProviderDebitCents" IS DISTINCT FROM NEW."providerAmountCents"-NEW."transferAmountCents" OR NEW."transferAmountCents"<=0 THEN RAISE EXCEPTION 'Recurring transfer entitlement mismatch'; END IF;
   SELECT * INTO pp FROM "ProviderProfile" WHERE "userId"=NEW."providerUserId" FOR SHARE;
   IF NOT COALESCE(pp."accountStatus"='active' AND (CASE WHEN NEW."stripeMode"='live' THEN pp."stripeLivePayoutStatus" ELSE pp."stripeTestPayoutStatus" END)='active' AND (CASE WHEN NEW."stripeMode"='live' THEN pp."stripeLiveAccountId" ELSE pp."stripeTestAccountId" END)=NEW."providerAccountId",false) THEN RAISE EXCEPTION 'Original recurring provider payout account unavailable'; END IF;
   NEW."transferAttemptedAt":=clock_timestamp();
  END IF;
  IF NEW."transferAttemptedAt" IS NULL AND (NEW."transferAmountCents" IS NOT NULL OR NEW."transferBaseProviderDebitCents" IS NOT NULL OR NEW."stripeTransferId" IS NOT NULL) THEN RAISE EXCEPTION 'Recurring transfer needs a reserved baseline'; END IF;
  IF OLD."createAttemptedAt" IS NULL AND NEW."createAttemptedAt" IS NOT NULL THEN NEW."createAttemptedAt":=clock_timestamp(); END IF;
  IF OLD."confirmAttemptedAt" IS NULL AND NEW."confirmAttemptedAt" IS NOT NULL THEN NEW."confirmAttemptedAt":=clock_timestamp(); END IF;
  IF NEW."lastRecoveryAttemptId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "RecurringChargeRecovery" WHERE id=NEW."lastRecoveryAttemptId" AND "chargeId"=NEW.id) THEN RAISE EXCEPTION 'Recurring recovery pointer mismatch'; END IF;
  RETURN NEW;
 END IF;
 IF NEW."sourceVisitId" IS NOT NULL THEN
  PERFORM id FROM "ServiceVisit" WHERE id=NEW."sourceVisitId" FOR UPDATE;
 ELSE
  FOR visit_id IN SELECT "visitId" FROM "RecurringBillLine" WHERE "billId"=NEW."monthlyBillId" AND "amountCents">0 ORDER BY "visitId" LOOP
   PERFORM id FROM "ServiceVisit" WHERE id=visit_id FOR UPDATE;
  END LOOP;
 END IF;
 SELECT * INTO p FROM "RecurringPlan" WHERE id=NEW."planId";
 PERFORM id FROM "ServiceAgreement" WHERE id=p."agreementId" FOR UPDATE;
 SELECT * INTO p FROM "RecurringPlan" WHERE id=NEW."planId" FOR UPDATE;
 SELECT * INTO s FROM "RecurringSubscription" WHERE id=NEW."subscriptionId" FOR SHARE;
 IF p.id IS NULL OR s.id IS NULL OR s."planId"<>p.id OR p."acceptedAt" IS NULL OR s."cardVerifiedAt" IS NULL OR
  (NEW."agreementId",NEW."communityId",NEW."providerUserId",NEW."payerUserId",NEW."unitId",NEW."customerId",NEW."paymentMethodId",NEW."receiptEmail",NEW."termsToken",NEW.currency) IS DISTINCT FROM
  (p."agreementId",p."communityId",p."providerUserId",s."payerUserId",s."unitId",s."customerId",s."paymentMethodId",s."receiptEmail",s."termsToken",p.currency) THEN RAISE EXCEPTION 'Recurring source authorization mismatch'; END IF;
 IF NEW."monthlyBillId" IS NOT NULL THEN
  SELECT * INTO b FROM "RecurringMonthlyBill" WHERE id=NEW."monthlyBillId";
  IF p."billingMode"<>'monthly' OR b.id IS NULL OR (b."planId",b."subscriptionId",b."unitId",b."payerUserId",b.month,b."amountCents") IS DISTINCT FROM (p.id,s.id,s."unitId",s."payerUserId",NEW."localMonth",NEW."providerAmountCents") THEN RAISE EXCEPTION 'Recurring sealed bill mismatch'; END IF;
 ELSE
  SELECT * INTO v FROM "ServiceVisit" WHERE id=NEW."sourceVisitId" FOR UPDATE;
  IF p."billingMode"<>'per_visit' OR v.id IS NULL OR v.status<>'completed' OR v."completedAt" IS NULL OR v."redoOfVisitId" IS NOT NULL OR
   (v."recurringSubscriptionId",v."unitId",v."billingPayerUserId",v."recurringMonth",v."allocatedVisitCents") IS DISTINCT FROM (s.id,s."unitId",s."payerUserId",NEW."localMonth",NEW."providerAmountCents") THEN RAISE EXCEPTION 'Recurring per-visit source mismatch'; END IF;
 END IF;
 PERFORM id FROM "User" WHERE id=s."payerUserId" FOR SHARE;
 IF NOT EXISTS(SELECT 1 FROM "User" WHERE id=s."payerUserId" AND "isVerified" AND (CASE WHEN NEW."stripeMode"='live' THEN "stripeLiveCustomerId" ELSE "stripeTestCustomerId" END)=s."customerId") THEN RAISE EXCEPTION 'Original payer customer mismatch'; END IF;
 SELECT * INTO pp FROM "ProviderProfile" WHERE "userId"=p."providerUserId" FOR SHARE;
 IF NOT COALESCE(pp."accountStatus"='active' AND (CASE WHEN NEW."stripeMode"='live' THEN pp."stripeLivePayoutStatus" ELSE pp."stripeTestPayoutStatus" END)='active' AND (CASE WHEN NEW."stripeMode"='live' THEN pp."stripeLiveAccountId" ELSE pp."stripeTestAccountId" END)=NEW."providerAccountId",false) THEN RAISE EXCEPTION 'Recurring provider account mismatch'; END IF;
 SELECT * INTO c FROM "Community" WHERE id=p."communityId" FOR UPDATE;
 IF NEW."hoaBps"<>c."hoaRevenueShareBps" THEN RAISE EXCEPTION 'Recurring HOA rate mismatch'; END IF;
 IF NEW.status<>'pending' OR NEW."stripePaymentIntentId" IS NOT NULL OR NEW."stripeChargeId" IS NOT NULL OR NEW."stripeTransferId" IS NOT NULL OR NEW."createAttemptedAt" IS NOT NULL OR NEW."confirmAttemptedAt" IS NOT NULL OR NEW."transferAttemptedAt" IS NOT NULL OR NEW."providerAdvancedAt" IS NOT NULL OR NEW."transferAmountCents" IS NOT NULL OR NEW."transferBaseProviderDebitCents" IS NOT NULL OR NEW."paidAt" IS NOT NULL OR NEW."lastRecoveryAttemptId" IS NOT NULL OR NEW."observedRefundedCents"<>0 OR NEW."observedReversedCents"<>0 OR NEW."refundedCents"<>0 OR NEW."providerReversedCents"<>0 THEN RAISE EXCEPTION 'Recurring financial identity must start unattempted'; END IF;
 RETURN NEW;
END $function$;
