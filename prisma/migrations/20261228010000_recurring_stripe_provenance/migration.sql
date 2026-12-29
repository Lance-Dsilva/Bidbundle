-- Separate recurring billing by Stripe environment (#56), as 20261212000000 did
-- for one-time payments. Existing rows stay sandbox; nothing is rewritten.
ALTER TABLE "RecurringPlan" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "RecurringSubscription" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "RecurringCharge" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "RecurringChargeRefund" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));

-- The mode always comes from the parent record, never from the caller.
CREATE FUNCTION enforce_recurring_stripe_mode() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE expected_mode TEXT;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW."stripeMode" IS DISTINCT FROM OLD."stripeMode" THEN RAISE EXCEPTION 'Stripe mode is immutable' USING ERRCODE='23514'; END IF;
  RETURN NEW;
 END IF;
 CASE TG_TABLE_NAME
  WHEN 'RecurringPlan' THEN SELECT "stripeMode" INTO expected_mode FROM "ServiceAgreement" WHERE id=NEW."agreementId";
  WHEN 'RecurringSubscription' THEN SELECT "stripeMode" INTO expected_mode FROM "RecurringPlan" WHERE id=NEW."planId";
  WHEN 'RecurringCharge' THEN SELECT "stripeMode" INTO expected_mode FROM "RecurringSubscription" WHERE id=NEW."subscriptionId";
  WHEN 'RecurringChargeRefund' THEN SELECT "stripeMode" INTO expected_mode FROM "RecurringCharge" WHERE id=NEW."chargeId";
 END CASE;
 IF expected_mode IS NULL THEN RAISE EXCEPTION 'Stripe provenance parent missing' USING ERRCODE='23514'; END IF;
 NEW."stripeMode":=expected_mode;
 IF TG_TABLE_NAME='RecurringCharge' AND expected_mode='live' THEN
  IF NEW."hoaBps"<>0 OR NEW."hoaShareCents"<>0 OR NEW."referralCreditCents"<>0 THEN RAISE EXCEPTION 'Live recurring charges cannot carry HOA share or neighbor credit' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
-- "000_" makes these run before the existing guards, which read the mode.
CREATE TRIGGER "000_RecurringPlan_stripe_provenance" BEFORE INSERT OR UPDATE ON "RecurringPlan" FOR EACH ROW EXECUTE FUNCTION enforce_recurring_stripe_mode();
CREATE TRIGGER "000_RecurringSubscription_stripe_provenance" BEFORE INSERT OR UPDATE ON "RecurringSubscription" FOR EACH ROW EXECUTE FUNCTION enforce_recurring_stripe_mode();
CREATE TRIGGER "000_RecurringCharge_stripe_provenance" BEFORE INSERT OR UPDATE ON "RecurringCharge" FOR EACH ROW EXECUTE FUNCTION enforce_recurring_stripe_mode();
CREATE TRIGGER "000_RecurringChargeRefund_stripe_provenance" BEFORE INSERT OR UPDATE ON "RecurringChargeRefund" FOR EACH ROW EXECUTE FUNCTION enforce_recurring_stripe_mode();

CREATE FUNCTION enforce_recurring_observation_mode() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (SELECT "stripeMode" FROM "RecurringCharge" WHERE id=NEW."chargeId") IS DISTINCT FROM (SELECT "stripeMode" FROM "StripeTestEvent" WHERE id=NEW."eventId") THEN RAISE EXCEPTION 'Event Stripe mode mismatch' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "000_RecurringFinancialObservation_stripe_provenance" BEFORE INSERT ON "RecurringFinancialObservation" FOR EACH ROW EXECUTE FUNCTION enforce_recurring_observation_mode();

-- The two guards below keep their current bodies. The only change is which
-- Stripe customer/account columns they read: live rows read the live ones.
CREATE OR REPLACE FUNCTION public.recurring_subscription_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; current_day date;
BEGIN
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId";
 PERFORM 1 FROM "ServiceAgreement" WHERE "id"=p."agreementId" FOR UPDATE;
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId" FOR UPDATE;
 current_day:=(clock_timestamp() AT TIME ZONE p."timezone")::date;
 IF TG_OP='INSERT' OR (TG_OP='UPDATE' AND OLD."status"='pending' AND NEW."status"='active') THEN
  PERFORM 1 FROM "User" WHERE "id"=NEW."payerUserId" FOR SHARE; PERFORM 1 FROM "Community" WHERE "id"=p."communityId" FOR SHARE; PERFORM 1 FROM "CommunityMembership" WHERE "id"=NEW."membershipId" FOR SHARE;
  IF p."status"<>'active' OR p."acceptedAt" IS NULL OR NEW."monthlyCapCents"<>p."monthlyPriceCents" OR NEW."currency"<>p."currency" OR NEW."termsVersion"<>'recurring-monthly-cap-v1' OR (NEW."startDate"<>to_char(NEW."startDate"::date,'YYYY-MM-DD') OR NEW."startDate"::date<p."anchorDate"::date OR (TG_OP='INSERT' AND NEW."startDate"::date<current_day)) OR NOT EXISTS(SELECT 1 FROM "User" u JOIN "CommunityMembership" m ON m."userId"=u."id" JOIN "Community" c ON c."id"=m."communityId" WHERE u."id"=NEW."payerUserId" AND u."role"='homeowner' AND u."isVerified" AND lower(trim(u."email"))=NEW."receiptEmail" AND m."id"=NEW."membershipId" AND m."unitId"=NEW."unitId" AND m."status"='active' AND c."id"=p."communityId" AND c."status"='active') THEN RAISE EXCEPTION 'Recurring consent authority changed'; END IF;
 END IF;
 IF TG_OP='INSERT' THEN
  IF NEW."status"<>'pending' OR NEW."customerId" IS NOT NULL OR NEW."paymentMethodId" IS NOT NULL OR NEW."setupIntentId" IS NOT NULL OR NEW."cardVerifiedAt" IS NOT NULL OR NEW."stopKind" IS NOT NULL OR NEW."stopEffectiveDate" IS NOT NULL OR NEW."stopRequestedAt" IS NOT NULL OR NEW."stoppedAt" IS NOT NULL THEN RAISE EXCEPTION 'New recurring consent requires unverified card'; END IF; NEW."acceptedAt":=clock_timestamp();
 ELSE
  IF ROW(NEW."id",NEW."planId",NEW."payerUserId",NEW."unitId",NEW."membershipId",NEW."startDate",NEW."monthlyCapCents",NEW."currency",NEW."termsVersion",NEW."termsToken",NEW."acceptedAt",NEW."receiptEmail",NEW."createdAt") IS DISTINCT FROM ROW(OLD."id",OLD."planId",OLD."payerUserId",OLD."unitId",OLD."membershipId",OLD."startDate",OLD."monthlyCapCents",OLD."currency",OLD."termsVersion",OLD."termsToken",OLD."acceptedAt",OLD."receiptEmail",OLD."createdAt") THEN RAISE EXCEPTION 'Recurring consent identity is immutable'; END IF;
  IF OLD."cardVerifiedAt" IS NOT NULL AND ROW(NEW."customerId",NEW."paymentMethodId",NEW."setupIntentId",NEW."cardVerifiedAt") IS DISTINCT FROM ROW(OLD."customerId",OLD."paymentMethodId",OLD."setupIntentId",OLD."cardVerifiedAt") THEN RAISE EXCEPTION 'Recurring card identity is immutable'; END IF;
  IF OLD."stopKind" IS NOT NULL AND ROW(NEW."stopKind",NEW."stopRequestedAt",NEW."stopEffectiveDate") IS DISTINCT FROM ROW(OLD."stopKind",OLD."stopRequestedAt",OLD."stopEffectiveDate") THEN RAISE EXCEPTION 'Recurring notice is immutable'; END IF;
  IF OLD."status"='pending' AND NEW."status"='active' THEN
   IF NEW."customerId" IS NULL OR coalesce(length(NEW."paymentMethodId"),0)=0 OR coalesce(length(NEW."setupIntentId"),0)=0 OR NOT EXISTS(SELECT 1 FROM "User" WHERE "id"=NEW."payerUserId" AND (CASE WHEN NEW."stripeMode"='live' THEN "stripeLiveCustomerId" ELSE "stripeTestCustomerId" END)=NEW."customerId") THEN RAISE EXCEPTION 'Recurring activation requires owned verified card'; END IF;NEW."cardVerifiedAt":=clock_timestamp();
  ELSIF OLD."status"='pending' AND NEW."status"='cancelled' THEN NEW."stoppedAt":=clock_timestamp();
  ELSIF OLD."status"='active' AND NEW."status" IN ('paused','cancelled') THEN
   IF NOT (NEW."status"='cancelled' AND p."status"='ended' AND p."endEffectiveDate" IS NOT NULL AND current_day>=p."endEffectiveDate"::date) AND (OLD."stopEffectiveDate" IS NULL OR current_day<OLD."stopEffectiveDate"::date OR (NEW."status"='paused') IS DISTINCT FROM (OLD."stopKind"='pause')) THEN RAISE EXCEPTION 'Subscription notice has not elapsed'; END IF; NEW."stoppedAt":=clock_timestamp();
  ELSIF NEW."status"<>OLD."status" OR ROW(NEW."customerId",NEW."paymentMethodId",NEW."setupIntentId",NEW."cardVerifiedAt",NEW."stoppedAt") IS DISTINCT FROM ROW(OLD."customerId",OLD."paymentMethodId",OLD."setupIntentId",OLD."cardVerifiedAt",OLD."stoppedAt") THEN RAISE EXCEPTION 'Invalid subscription transition'; END IF;
  IF OLD."stopKind" IS NULL AND NEW."stopKind" IS NOT NULL THEN
   IF NEW."status"<>'active' OR NEW."stopEffectiveDate" IS NULL OR NEW."stopEffectiveDate"<>to_char(NEW."stopEffectiveDate"::date,'YYYY-MM-DD') OR NEW."stopEffectiveDate"::date<current_day+30 THEN RAISE EXCEPTION 'Subscription needs 30 local days notice'; END IF;NEW."stopRequestedAt":=clock_timestamp();
  ELSIF OLD."stopKind" IS NULL AND ROW(NEW."stopRequestedAt",NEW."stopEffectiveDate") IS DISTINCT FROM ROW(OLD."stopRequestedAt",OLD."stopEffectiveDate") THEN RAISE EXCEPTION 'Notice requires explicit action'; END IF;
 END IF;RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.recurring_charge_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; s "RecurringSubscription"; b "RecurringMonthlyBill"; v "ServiceVisit"; c "Community"; pp "ProviderProfile"; visit_id text;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Recurring charge audit cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  PERFORM id FROM "Community" WHERE id=NEW."communityId" FOR UPDATE;
  IF (to_jsonb(NEW)-ARRAY['status','failureCode','reconciliationHoldReason','stripePaymentIntentId','stripeChargeId','createAttemptedAt','confirmAttemptedAt','lastRecoveryAttemptId','stripeTransferId','transferAttemptedAt','transferAmountCents','transferBaseProviderDebitCents','refundedCents','providerReversedCents','observedRefundedCents','observedReversedCents','paidAt','creditSettledAt','updatedAt']) IS DISTINCT FROM
     (to_jsonb(OLD)-ARRAY['status','failureCode','reconciliationHoldReason','stripePaymentIntentId','stripeChargeId','createAttemptedAt','confirmAttemptedAt','lastRecoveryAttemptId','stripeTransferId','transferAttemptedAt','transferAmountCents','transferBaseProviderDebitCents','refundedCents','providerReversedCents','observedRefundedCents','observedReversedCents','paidAt','creditSettledAt','updatedAt']) THEN RAISE EXCEPTION 'Recurring charge identity is immutable'; END IF;
  IF (OLD."stripePaymentIntentId" IS NOT NULL AND NEW."stripePaymentIntentId" IS DISTINCT FROM OLD."stripePaymentIntentId") OR (OLD."stripeChargeId" IS NOT NULL AND NEW."stripeChargeId" IS DISTINCT FROM OLD."stripeChargeId") OR (OLD."stripeTransferId" IS NOT NULL AND NEW."stripeTransferId" IS DISTINCT FROM OLD."stripeTransferId") OR (OLD."createAttemptedAt" IS NOT NULL AND NEW."createAttemptedAt" IS DISTINCT FROM OLD."createAttemptedAt") OR (OLD."confirmAttemptedAt" IS NOT NULL AND NEW."confirmAttemptedAt" IS DISTINCT FROM OLD."confirmAttemptedAt") OR (OLD."transferAttemptedAt" IS NOT NULL AND (NEW."transferAttemptedAt",NEW."transferAmountCents",NEW."transferBaseProviderDebitCents") IS DISTINCT FROM (OLD."transferAttemptedAt",OLD."transferAmountCents",OLD."transferBaseProviderDebitCents")) THEN RAISE EXCEPTION 'Recurring operation identity is immutable'; END IF;
  IF OLD."paidAt" IS NOT NULL AND NEW."paidAt" IS DISTINCT FROM OLD."paidAt" THEN RAISE EXCEPTION 'Recurring paid timestamp is immutable'; END IF;
  IF NEW."refundedCents"<OLD."refundedCents" OR NEW."providerReversedCents"<OLD."providerReversedCents" THEN RAISE EXCEPTION 'Recurring financial totals cannot decrease'; END IF;
  IF NEW."transferAttemptedAt" IS NOT NULL AND OLD."transferAttemptedAt" IS NULL THEN
   IF (NEW."cashAmountCents"=0 AND NEW."referralCreditCents"=NEW."amountCents" AND NEW.status='pending') IS NOT TRUE AND (NEW.status NOT IN('succeeded','partially_refunded') OR NEW."stripeChargeId" IS NULL) OR NEW."reconciliationHoldReason" IS NOT NULL OR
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
 IF NEW.status<>'pending' OR NEW."stripePaymentIntentId" IS NOT NULL OR NEW."stripeChargeId" IS NOT NULL OR NEW."stripeTransferId" IS NOT NULL OR NEW."createAttemptedAt" IS NOT NULL OR NEW."confirmAttemptedAt" IS NOT NULL OR NEW."transferAttemptedAt" IS NOT NULL OR NEW."transferAmountCents" IS NOT NULL OR NEW."transferBaseProviderDebitCents" IS NOT NULL OR NEW."paidAt" IS NOT NULL OR NEW."lastRecoveryAttemptId" IS NOT NULL OR NEW."observedRefundedCents"<>0 OR NEW."observedReversedCents"<>0 OR NEW."refundedCents"<>0 OR NEW."providerReversedCents"<>0 THEN RAISE EXCEPTION 'Recurring financial identity must start unattempted'; END IF;
 RETURN NEW;
END $function$;
