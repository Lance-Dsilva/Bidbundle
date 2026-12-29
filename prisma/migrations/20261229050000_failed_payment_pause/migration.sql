-- Failed monthly payments (#140): two automatic retries, then the home's visits
-- pause until the resident pays. Additive: new columns with defaults and new
-- branches in four guards. Nothing runs until the recurring switches are on.
ALTER TABLE "RecurringCharge" ADD COLUMN "firstFailedAt" TIMESTAMP(3), ADD COLUMN "autoRetries" INTEGER NOT NULL DEFAULT 0 CHECK ("autoRetries" BETWEEN 0 AND 2), ADD COLUMN "lastAutoRetryAt" TIMESTAMP(3);
ALTER TABLE "RecurringSubscription" ADD COLUMN "paymentPausedAt" TIMESTAMP(3), ADD COLUMN "visitsResumeOn" TEXT;
ALTER TABLE "ServiceVisit" ADD COLUMN "paymentHeld" BOOLEAN NOT NULL DEFAULT false;

-- The current guard bodies; only the payment retry and pause lines are new.
CREATE OR REPLACE FUNCTION public.recurring_charge_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; s "RecurringSubscription"; b "RecurringMonthlyBill"; v "ServiceVisit"; c "Community"; pp "ProviderProfile"; visit_id text; zone text;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Recurring charge audit cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  PERFORM id FROM "Community" WHERE id=NEW."communityId" FOR UPDATE;
  IF (to_jsonb(NEW)-ARRAY['status','failureCode','reconciliationHoldReason','stripePaymentIntentId','stripeChargeId','createAttemptedAt','confirmAttemptedAt','lastRecoveryAttemptId','stripeTransferId','transferAttemptedAt','firstFailedAt','autoRetries','lastAutoRetryAt','providerAdvancedAt','transferAmountCents','transferBaseProviderDebitCents','refundedCents','providerReversedCents','observedRefundedCents','observedReversedCents','paidAt','creditSettledAt','updatedAt']) IS DISTINCT FROM
     (to_jsonb(OLD)-ARRAY['status','failureCode','reconciliationHoldReason','stripePaymentIntentId','stripeChargeId','createAttemptedAt','confirmAttemptedAt','lastRecoveryAttemptId','stripeTransferId','transferAttemptedAt','firstFailedAt','autoRetries','lastAutoRetryAt','providerAdvancedAt','transferAmountCents','transferBaseProviderDebitCents','refundedCents','providerReversedCents','observedRefundedCents','observedReversedCents','paidAt','creditSettledAt','updatedAt']) THEN RAISE EXCEPTION 'Recurring charge identity is immutable'; END IF;
  IF (OLD."stripePaymentIntentId" IS NOT NULL AND NEW."stripePaymentIntentId" IS DISTINCT FROM OLD."stripePaymentIntentId") OR (OLD."stripeChargeId" IS NOT NULL AND NEW."stripeChargeId" IS DISTINCT FROM OLD."stripeChargeId") OR (OLD."stripeTransferId" IS NOT NULL AND NEW."stripeTransferId" IS DISTINCT FROM OLD."stripeTransferId") OR (OLD."createAttemptedAt" IS NOT NULL AND NEW."createAttemptedAt" IS DISTINCT FROM OLD."createAttemptedAt") OR (OLD."confirmAttemptedAt" IS NOT NULL AND NEW."confirmAttemptedAt" IS DISTINCT FROM OLD."confirmAttemptedAt") OR (OLD."transferAttemptedAt" IS NOT NULL AND (NEW."transferAttemptedAt",NEW."transferAmountCents",NEW."transferBaseProviderDebitCents") IS DISTINCT FROM (OLD."transferAttemptedAt",OLD."transferAmountCents",OLD."transferBaseProviderDebitCents")) THEN RAISE EXCEPTION 'Recurring operation identity is immutable'; END IF;
  IF NEW."providerAdvancedAt" IS DISTINCT FROM OLD."providerAdvancedAt" AND (OLD."providerAdvancedAt" IS NOT NULL OR OLD."transferAttemptedAt" IS NOT NULL OR NEW."transferAttemptedAt" IS NULL) THEN RAISE EXCEPTION 'A provider advance is recorded once, with its transfer'; END IF;
  IF (OLD."firstFailedAt" IS NOT NULL AND NEW."firstFailedAt" IS DISTINCT FROM OLD."firstFailedAt") OR NEW."autoRetries" NOT IN (OLD."autoRetries",OLD."autoRetries"+1) THEN RAISE EXCEPTION 'Failed payment history is immutable'; END IF;
  IF OLD."firstFailedAt" IS NULL AND NEW."firstFailedAt" IS NOT NULL THEN NEW."firstFailedAt":=clock_timestamp() AT TIME ZONE 'UTC'; END IF;
  -- The same payment is tried again 3 and 7 calendar days (UTC) after it first failed.
  IF NEW."autoRetries">OLD."autoRetries" AND (NEW."firstFailedAt" IS NULL OR NEW."paidAt" IS NOT NULL OR (clock_timestamp() AT TIME ZONE 'UTC')::date<NEW."firstFailedAt"::date+(CASE WHEN NEW."autoRetries"=1 THEN 3 ELSE 7 END) OR (OLD."lastAutoRetryAt" IS NOT NULL AND (clock_timestamp() AT TIME ZONE 'UTC')::date<=OLD."lastAutoRetryAt"::date)) THEN RAISE EXCEPTION 'Payment retry is not due'; END IF;
  NEW."lastAutoRetryAt":=CASE WHEN NEW."autoRetries">OLD."autoRetries" THEN clock_timestamp() AT TIME ZONE 'UTC' ELSE OLD."lastAutoRetryAt" END;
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

CREATE OR REPLACE FUNCTION public.recurring_subscription_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; e "ServiceTemplateEnrollment"; current_day date; expected_cap bigint; left_service boolean:=false;
BEGIN
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId";
 PERFORM 1 FROM "ServiceAgreement" WHERE "id"=p."agreementId" FOR UPDATE;
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId" FOR UPDATE;
 current_day:=(clock_timestamp() AT TIME ZONE p."timezone")::date;
 expected_cap:=p."monthlyPriceCents";
 IF p."pricingSource"='rate_card' THEN
  SELECT * INTO e FROM "ServiceTemplateEnrollment" WHERE "id"=NEW."enrollmentId";
  -- Leaving is always recorded on the enrollment first; its trigger stops billing.
  left_service:=e."id" IS NULL OR e."status"<>'active';
  expected_cap:=recurring_rate_card_cap_cents(p."agreementId",e."answers");
 ELSIF NEW."enrollmentId" IS NOT NULL THEN RAISE EXCEPTION 'Only rate-card service follows an enrollment'; END IF;
 IF TG_OP='INSERT' OR (TG_OP='UPDATE' AND OLD."status"='pending' AND NEW."status"='active') THEN
  PERFORM 1 FROM "User" WHERE "id"=NEW."payerUserId" FOR SHARE; PERFORM 1 FROM "Community" WHERE "id"=p."communityId" FOR SHARE; PERFORM 1 FROM "CommunityMembership" WHERE "id"=NEW."membershipId" FOR SHARE;
  IF p."status"<>'active' OR p."acceptedAt" IS NULL OR NEW."monthlyCapCents" IS DISTINCT FROM expected_cap OR NEW."currency"<>p."currency" OR NEW."termsVersion"<>p."termsVersion" OR (NEW."startDate"<>to_char(NEW."startDate"::date,'YYYY-MM-DD') OR NEW."startDate"::date<p."anchorDate"::date OR (TG_OP='INSERT' AND NEW."startDate"::date<current_day)) OR NOT EXISTS(SELECT 1 FROM "User" u JOIN "CommunityMembership" m ON m."userId"=u."id" JOIN "Community" c ON c."id"=m."communityId" WHERE u."id"=NEW."payerUserId" AND u."role"='homeowner' AND u."isVerified" AND lower(trim(u."email"))=NEW."receiptEmail" AND m."id"=NEW."membershipId" AND m."unitId"=NEW."unitId" AND m."status"='active' AND c."id"=p."communityId" AND c."status"='active') THEN RAISE EXCEPTION 'Recurring consent authority changed'; END IF;
  IF p."pricingSource"='rate_card' AND (left_service OR (e."agreementId",e."unitId",e."membershipId",e."payerUserId") IS DISTINCT FROM (p."agreementId",NEW."unitId",NEW."membershipId",NEW."payerUserId") OR (NEW."startDate"::date-p."anchorDate"::date)%7<>0 OR (TG_OP='INSERT' AND NEW."startDate"::date<current_day+2)) THEN RAISE EXCEPTION 'Recurring consent must match the home''s active enrollment and a route day'; END IF;
 END IF;
 IF NEW."paymentPausedAt" IS DISTINCT FROM (CASE WHEN TG_OP='UPDATE' THEN OLD."paymentPausedAt" END) THEN
  -- Paused 7 days after a bill first failed; resumed only when no failed bill is left.
  -- A bill follows the resident, so leaving and joining again does not clear it.
  IF TG_OP='INSERT' OR NEW."status"<>'active' OR (NEW."paymentPausedAt" IS NOT NULL AND OLD."paymentPausedAt" IS NOT NULL) OR
   (NEW."paymentPausedAt" IS NOT NULL) IS DISTINCT FROM EXISTS(SELECT 1 FROM "RecurringCharge" fc WHERE fc."planId"=NEW."planId" AND fc."payerUserId"=NEW."payerUserId" AND fc.status<>'canceled' AND fc."paidAt" IS NULL AND fc."firstFailedAt" IS NOT NULL AND (NEW."paymentPausedAt" IS NULL OR fc."firstFailedAt"::date+7<=(clock_timestamp() AT TIME ZONE 'UTC')::date)) THEN RAISE EXCEPTION 'Payment pause does not match the unpaid bills'; END IF;
  IF NEW."paymentPausedAt" IS NOT NULL THEN NEW."paymentPausedAt":=clock_timestamp() AT TIME ZONE 'UTC'; END IF;
 END IF;
 IF TG_OP='INSERT' AND EXISTS(SELECT 1 FROM "RecurringCharge" fc WHERE fc."planId"=NEW."planId" AND fc."payerUserId"=NEW."payerUserId" AND fc.status<>'canceled' AND fc."paidAt" IS NULL AND fc."firstFailedAt" IS NOT NULL) THEN RAISE EXCEPTION 'An unpaid bill must be paid before joining again'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW."status"<>'pending' OR NEW."customerId" IS NOT NULL OR NEW."paymentMethodId" IS NOT NULL OR NEW."setupIntentId" IS NOT NULL OR NEW."cardVerifiedAt" IS NOT NULL OR NEW."stopKind" IS NOT NULL OR NEW."stopEffectiveDate" IS NOT NULL OR NEW."stopRequestedAt" IS NOT NULL OR NEW."stoppedAt" IS NOT NULL THEN RAISE EXCEPTION 'New recurring consent requires unverified card'; END IF; NEW."acceptedAt":=clock_timestamp();
 ELSE
  -- A replacement card: only the one this resident paid a declined bill of this
  -- subscription with, and agreed to use for later bills.
  IF (to_jsonb(NEW)-ARRAY['paymentMethodId','setupIntentId','updatedAt'])=(to_jsonb(OLD)-ARRAY['paymentMethodId','setupIntentId','updatedAt']) AND NEW."setupIntentId" IS DISTINCT FROM OLD."setupIntentId"
   AND EXISTS(SELECT 1 FROM "RecurringChargeRecovery" r JOIN "RecurringCharge" rc ON rc.id=r."chargeId" WHERE rc."subscriptionId"=NEW."id" AND rc."customerId"=NEW."customerId" AND rc."paidAt" IS NOT NULL AND r."useForLater" AND r."payerUserId"=NEW."payerUserId" AND r."paymentMethodId"=NEW."paymentMethodId" AND r."setupIntentId"=NEW."setupIntentId") THEN RETURN NEW; END IF;
  IF ROW(NEW."id",NEW."planId",NEW."payerUserId",NEW."unitId",NEW."membershipId",NEW."startDate",NEW."monthlyCapCents",NEW."currency",NEW."termsVersion",NEW."termsToken",NEW."acceptedAt",NEW."receiptEmail",NEW."createdAt",NEW."enrollmentId") IS DISTINCT FROM ROW(OLD."id",OLD."planId",OLD."payerUserId",OLD."unitId",OLD."membershipId",OLD."startDate",OLD."monthlyCapCents",OLD."currency",OLD."termsVersion",OLD."termsToken",OLD."acceptedAt",OLD."receiptEmail",OLD."createdAt",OLD."enrollmentId") THEN RAISE EXCEPTION 'Recurring consent identity is immutable'; END IF;
  IF OLD."cardVerifiedAt" IS NOT NULL AND ROW(NEW."customerId",NEW."paymentMethodId",NEW."setupIntentId",NEW."cardVerifiedAt") IS DISTINCT FROM ROW(OLD."customerId",OLD."paymentMethodId",OLD."setupIntentId",OLD."cardVerifiedAt") THEN RAISE EXCEPTION 'Recurring card identity is immutable'; END IF;
  IF OLD."stopKind" IS NOT NULL AND ROW(NEW."stopKind",NEW."stopRequestedAt",NEW."stopEffectiveDate") IS DISTINCT FROM ROW(OLD."stopKind",OLD."stopRequestedAt",OLD."stopEffectiveDate") THEN RAISE EXCEPTION 'Recurring notice is immutable'; END IF;
  IF OLD."status"='pending' AND NEW."status"='active' THEN
   IF NEW."customerId" IS NULL OR coalesce(length(NEW."paymentMethodId"),0)=0 OR coalesce(length(NEW."setupIntentId"),0)=0 OR NOT EXISTS(SELECT 1 FROM "User" WHERE "id"=NEW."payerUserId" AND (CASE WHEN NEW."stripeMode"='live' THEN "stripeLiveCustomerId" ELSE "stripeTestCustomerId" END)=NEW."customerId") THEN RAISE EXCEPTION 'Recurring activation requires owned verified card'; END IF;NEW."cardVerifiedAt":=clock_timestamp();
  ELSIF OLD."status"='pending' AND NEW."status"='cancelled' THEN NEW."stoppedAt":=clock_timestamp();
  ELSIF OLD."status"='active' AND NEW."status" IN ('paused','cancelled') THEN
   IF NOT (left_service AND NEW."status"='cancelled' AND NEW."stopKind"='cancel') AND NOT (NEW."status"='cancelled' AND p."status"='ended' AND p."endEffectiveDate" IS NOT NULL AND current_day>=p."endEffectiveDate"::date) AND (OLD."stopEffectiveDate" IS NULL OR current_day<OLD."stopEffectiveDate"::date OR (NEW."status"='paused') IS DISTINCT FROM (OLD."stopKind"='pause')) THEN RAISE EXCEPTION 'Subscription notice has not elapsed'; END IF; NEW."stoppedAt":=clock_timestamp();
  ELSIF NEW."status"<>OLD."status" OR ROW(NEW."customerId",NEW."paymentMethodId",NEW."setupIntentId",NEW."cardVerifiedAt",NEW."stoppedAt") IS DISTINCT FROM ROW(OLD."customerId",OLD."paymentMethodId",OLD."setupIntentId",OLD."cardVerifiedAt",OLD."stoppedAt") THEN RAISE EXCEPTION 'Invalid subscription transition'; END IF;
  IF OLD."stopKind" IS NULL AND NEW."stopKind" IS NOT NULL THEN
   IF p."pricingSource"='rate_card' THEN
    IF NOT left_service OR NEW."status"<>'cancelled' OR NEW."stopKind"<>'cancel' OR NEW."stopEffectiveDate" IS NULL OR NEW."stopEffectiveDate" NOT IN (to_char(current_day,'YYYY-MM-DD'),to_char(current_day+1,'YYYY-MM-DD')) THEN RAISE EXCEPTION 'Rate-card service stops at once, by leaving the service'; END IF;
   ELSIF NEW."status"<>'active' OR NEW."stopEffectiveDate" IS NULL OR NEW."stopEffectiveDate"<>to_char(NEW."stopEffectiveDate"::date,'YYYY-MM-DD') OR NEW."stopEffectiveDate"::date<current_day+30 THEN RAISE EXCEPTION 'Subscription needs 30 local days notice'; END IF;NEW."stopRequestedAt":=clock_timestamp();
  ELSIF OLD."stopKind" IS NULL AND ROW(NEW."stopRequestedAt",NEW."stopEffectiveDate") IS DISTINCT FROM ROW(OLD."stopRequestedAt",OLD."stopEffectiveDate") THEN RAISE EXCEPTION 'Notice requires explicit action'; END IF;
 END IF;RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.recurring_visit_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; s "RecurringSubscription"; o "ServiceOccurrence"; n integer; rank integer; expected integer; e "ServiceTemplateEnrollment"; c "ServiceAgreementRateCard"; priced integer; frequency text;
BEGIN
 SELECT * INTO o FROM "ServiceOccurrence" WHERE "id"=NEW."occurrenceId";
 IF TG_OP='UPDATE' AND (ROW(NEW."recurringSubscriptionId",NEW."recurringMonth") IS DISTINCT FROM ROW(OLD."recurringSubscriptionId",OLD."recurringMonth") OR (OLD."recurringSubscriptionId" IS NOT NULL AND ROW(NEW."occurrenceId",NEW."unitId",NEW."billingPayerUserId",NEW."allocatedVisitCents",NEW."requiresAfterPhoto",NEW."redoOfVisitId") IS DISTINCT FROM ROW(OLD."occurrenceId",OLD."unitId",OLD."billingPayerUserId",OLD."allocatedVisitCents",OLD."requiresAfterPhoto",OLD."redoOfVisitId"))) THEN RAISE EXCEPTION 'Recurring visit identity is immutable';END IF;
 IF o."recurringPlanId" IS NULL THEN IF NEW."recurringSubscriptionId" IS NOT NULL OR NEW."recurringMonth" IS NOT NULL THEN RAISE EXCEPTION 'Recurring visit requires recurring occurrence'; END IF;RETURN NEW;END IF;
 PERFORM 1 FROM "ServiceAgreement" WHERE "id"=o."agreementId" FOR UPDATE;
 SELECT * INTO o FROM "ServiceOccurrence" WHERE "id"=NEW."occurrenceId";
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=o."recurringPlanId" FOR UPDATE;
 SELECT * INTO s FROM "RecurringSubscription" WHERE "id"=NEW."recurringSubscriptionId" FOR SHARE;
 IF TG_OP='UPDATE' THEN
  IF NEW."paymentHeld" AND NOT OLD."paymentHeld" AND (NEW."status"<>'cancelled' OR OLD."status" NOT IN ('unscheduled','scheduled','en_route') OR s."paymentPausedAt" IS NULL) THEN RAISE EXCEPTION 'Only a payment pause holds a visit'; END IF;
  -- A visit held by a payment pause comes back after the resident pays. Nothing else reopens.
  IF OLD."paymentHeld" AND NOT NEW."paymentHeld" THEN
   IF NOT COALESCE(OLD."status"='cancelled' AND NEW."status"='unscheduled' AND s."status"='active' AND s."paymentPausedAt" IS NULL AND o."status" NOT IN ('completed','cancelled') AND o."recurringLocalDate"::date>(clock_timestamp() AT TIME ZONE p."timezone")::date AND (s."stopEffectiveDate" IS NULL OR o."recurringLocalDate"<s."stopEffectiveDate") AND (p."endEffectiveDate" IS NULL OR o."recurringLocalDate"<p."endEffectiveDate") AND NOT EXISTS(SELECT 1 FROM "RecurringBillLine" WHERE "visitId"=NEW."id"),false) THEN RAISE EXCEPTION 'A held visit returns only after payment'; END IF;
   RETURN NEW;
  END IF;
  IF OLD."status" IN ('completed','skipped','blocked','cancelled') AND NEW."status"<>OLD."status" THEN RAISE EXCEPTION 'Resolved recurring service cannot be reopened';END IF;
  IF NEW."status"='completed' AND OLD."status"<>'completed' AND (o."recurringLocalDate"::date>(clock_timestamp() AT TIME ZONE p."timezone")::date OR (s."stopEffectiveDate" IS NOT NULL AND o."recurringLocalDate">=s."stopEffectiveDate") OR (p."endEffectiveDate" IS NOT NULL AND o."recurringLocalDate">=p."endEffectiveDate")) THEN RAISE EXCEPTION 'Recurring service is future or outside notice coverage';END IF;
  IF EXISTS(SELECT 1 FROM "RecurringBillLine" WHERE "visitId"=NEW."id") AND ROW(NEW."status",NEW."completedAt",NEW."allocatedVisitCents",NEW."billingPayerUserId") IS DISTINCT FROM ROW(OLD."status",OLD."completedAt",OLD."allocatedVisitCents",OLD."billingPayerUserId") THEN RAISE EXCEPTION 'Sealed monthly service is immutable';END IF;RETURN NEW;
 END IF;
 IF o."status" IN ('completed','cancelled') OR NEW."status"<>'unscheduled' OR NEW."completedAt" IS NOT NULL THEN RAISE EXCEPTION 'New recurring service must start unscheduled';END IF;
 IF NOT COALESCE(p."status" IN ('active','ending') AND p."acceptedAt" IS NOT NULL AND o."recurringLocalDate">=p."anchorDate" AND (p."endEffectiveDate" IS NULL OR o."recurringLocalDate"<p."endEffectiveDate") AND s."planId"=p."id" AND s."status"='active' AND s."paymentPausedAt" IS NULL AND NOT NEW."paymentHeld" AND s."cardVerifiedAt" IS NOT NULL AND s."startDate"<=o."recurringLocalDate" AND (s."stopEffectiveDate" IS NULL OR o."recurringLocalDate"<s."stopEffectiveDate") AND NEW."unitId"=s."unitId" AND NEW."billingPayerUserId"=s."payerUserId" AND NEW."recurringMonth"=substring(o."recurringLocalDate",1,7) AND NEW."requiresAfterPhoto"=p."requiresAfterPhoto" AND NEW."redoOfVisitId" IS NULL,false) THEN RAISE EXCEPTION 'Invalid recurring visit authorization';END IF;
 SELECT count(*),count(*) FILTER(WHERE day::date<=o."recurringLocalDate"::date) INTO n,rank FROM generate_series((NEW."recurringMonth"||'-01')::date,((NEW."recurringMonth"||'-01')::date+interval '1 month - 1 day')::date,interval '1 day') day WHERE ((day::date-p."anchorDate"::date)%p."cadenceDays")=0;
 IF p."pricingSource"='rate_card' THEN
  SELECT * INTO e FROM "ServiceTemplateEnrollment" WHERE "id"=s."enrollmentId";
  SELECT * INTO c FROM "ServiceAgreementRateCard" WHERE "agreementId"=p."agreementId";
  SELECT "pricedHomes" INTO priced FROM "RecurringPlanMonth" WHERE "planId"=p."id" AND "month"=NEW."recurringMonth";
  IF priced IS NULL OR e."status" IS DISTINCT FROM 'active' OR (o."recurringLocalDate"::date-p."anchorDate"::date)%7<>0 THEN RAISE EXCEPTION 'Rate-card visit needs a counted month, an active enrollment and a route day'; END IF;
  expected:=recurring_rate_card_cents(c."rateCard",e."answers",priced);
  IF c."templateSnapshot"->>'priceUnit'='per_home_per_month' THEN expected:=expected/n+CASE WHEN rank<=expected%n THEN 1 ELSE 0 END;
  ELSE
   frequency:=e."answers"->>'frequency';
   IF frequency='every_2_weeks' AND (o."recurringLocalDate"::date-s."startDate"::date)%14<>0 THEN RAISE EXCEPTION 'Visit is outside the frequency this home chose'; END IF;
   IF frequency IN ('monthly','every_2_months','quarterly') AND EXISTS(SELECT 1 FROM "ServiceVisit" WHERE "recurringSubscriptionId"=s."id" AND "recurringMonth"=NEW."recurringMonth" AND "redoOfVisitId" IS NULL AND "id"<>NEW."id") THEN RAISE EXCEPTION 'Visit is outside the frequency this home chose'; END IF;
  END IF;
 ELSE
  expected:=p."monthlyPriceCents"/n+CASE WHEN rank<=p."monthlyPriceCents"%n THEN 1 ELSE 0 END;
 END IF;
 IF NEW."allocatedVisitCents" IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Recurring monthly allocation mismatch';END IF;
 IF EXISTS(SELECT 1 FROM "RecurringMonthlyBill" WHERE "subscriptionId"=s."id" AND "month"=NEW."recurringMonth") THEN RAISE EXCEPTION 'Cannot add service to a sealed month';END IF;RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.recurring_plan_month_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; today date; opens date; homes integer; previous integer;
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'A counted month is final'; END IF;
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId";
 PERFORM 1 FROM "ServiceAgreement" WHERE "id"=p."agreementId" FOR UPDATE;
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId" FOR UPDATE;
 today:=(clock_timestamp() AT TIME ZONE p."timezone")::date;
 -- The first month opens 7 days before the first visit, later months 7 days before the 1st.
 opens:=greatest((NEW."month"||'-01')::date,p."anchorDate"::date)-7;
 IF p."pricingSource"<>'rate_card' OR p."status" NOT IN ('active','ending') OR today<opens OR (NEW."month"||'-01')::date+interval '1 month'<=today OR ((NEW."month"||'-01')::date+interval '1 month')::date<=p."anchorDate"::date THEN RAISE EXCEPTION 'This month cannot be counted now'; END IF;
 SELECT count(*) INTO homes FROM "RecurringSubscription" WHERE "planId"=p."id" AND "status"='active' AND "paymentPausedAt" IS NULL;
 SELECT "pricedHomes" INTO previous FROM "RecurringPlanMonth" WHERE "planId"=p."id" AND "month"=to_char((NEW."month"||'-01')::date-interval '1 month','YYYY-MM');
 NEW."countedHomes":=homes;NEW."countedOn":=to_char(today,'YYYY-MM-DD');NEW."createdAt":=clock_timestamp();
 -- Counted late: residents did not get 7 days' notice, so the price cannot rise.
 NEW."pricedHomes":=CASE WHEN today>opens AND previous IS NOT NULL THEN greatest(homes,previous) ELSE homes END;
 RETURN NEW;
END $function$;
