-- #137: Bundleen's fee is added on top of the provider's price.
--
-- Before: amountCents (what the resident pays) was the provider's price and the
-- fee was taken out of it. After: amountCents = provider price + Bundleen fee,
-- and providerAmountCents is the provider's full price. Row shapes, column
-- names and the existing "provider = amount - fee" rules do not change.
--
-- This migration only re-points comparisons that assumed the old model:
--   * single-visit payments: the 10% fee ceiling becomes "fee <= amount", so the
--     $2.00 minimum fee can apply to small visits;
--   * capped enrollment payments, HOA savings snapshots, recurring charges and
--     recurring lines: the visit's allocated price is compared with the
--     provider amount instead of the resident total;
--   * recurring lines: the per-line fee is spread from one charge-level fee
--     (with its $2.00 minimum), so it is no longer floor(gross * feeBps);
--     the line and charge sum rules are unchanged;
--   * capped enrollment consent: also accepts the v2 terms, which carry the
--     fee settings the resident accepted.
-- Existing rows already satisfy every new rule. Enrollment payments written
-- under the old model (amountCents = visit price) still pass on later status
-- updates; new rows must use the fee-on-top shape.

ALTER TABLE "StripeTestPayment" DROP CONSTRAINT "StripeTestPayment_check";
ALTER TABLE "StripeTestPayment" ADD CONSTRAINT "StripeTestPayment_fee_within_amount"
  CHECK ("platformFeeCents" >= 0 AND "platformFeeCents" <= "amountCents");

ALTER TABLE "EnrollmentBillingConsent" DROP CONSTRAINT "EnrollmentBillingConsent_termsVersion_check";
ALTER TABLE "EnrollmentBillingConsent" ADD CONSTRAINT "EnrollmentBillingConsent_termsVersion_check"
  CHECK ("termsVersion" = 'capped-completed-visit-v1' OR "termsVersion" LIKE 'capped-completed-visit-v2;bundleen-fee-on-top:%');

CREATE OR REPLACE FUNCTION public.bundleen_payment_enrollment_identity()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE a "AgreementBillingAuthorization"%ROWTYPE; e "EnrollmentBillingConsent"%ROWTYPE;
BEGIN
 IF TG_OP='UPDATE' AND NEW."enrollmentAuthorizationId" IS DISTINCT FROM OLD."enrollmentAuthorizationId" THEN RAISE EXCEPTION 'Payment authorization identity is immutable'; END IF;
 IF NEW."enrollmentAuthorizationId" IS NOT NULL THEN
  SELECT * INTO a FROM "AgreementBillingAuthorization" WHERE "id"=NEW."enrollmentAuthorizationId";
  SELECT * INTO e FROM "EnrollmentBillingConsent" WHERE "id"=a."enrollmentConsentId";
  IF NOT COALESCE(a."agreementId"=NEW."agreementId" AND a."payerUserId"=NEW."residentUserId" AND a."unitId"=NEW."unitId" AND e."termsToken"=NEW."termsToken" AND e."requestId"=NEW."requestId" AND e."providerUserId"=NEW."providerUserId" AND e."currency"=NEW."currency"
   AND EXISTS(SELECT 1 FROM "EnrollmentBillingCard" c WHERE c."consentId"=e."id" AND c."customerId"=NEW."customerId" AND c."paymentMethodId"=NEW."paymentMethodId")
   AND EXISTS(SELECT 1 FROM "ServiceVisit" v JOIN "ServiceOccurrence" o ON o."id"=v."occurrenceId" WHERE v."id"=NEW."visitId" AND v."unitId"=NEW."unitId" AND v."billingPayerUserId"=NEW."residentUserId" AND o."agreementId"=NEW."agreementId" AND (v."allocatedVisitCents"=NEW."providerAmountCents" OR (TG_OP='UPDATE' AND v."allocatedVisitCents"=OLD."amountCents")))
   AND EXISTS(SELECT 1 FROM "ServiceAgreement" g WHERE g."id"=NEW."agreementId" AND g."requestId"=NEW."requestId" AND g."communityId"=NEW."communityId" AND g."providerUserId"=NEW."providerUserId" AND g."currency"=NEW."currency"),false) THEN RAISE EXCEPTION 'Payment authorization does not match'; END IF;
 ELSIF EXISTS(SELECT 1 FROM "HoaServiceRequest" WHERE "id"=NEW."requestId" AND "stripeTestEnrollmentRequired") THEN RAISE EXCEPTION 'Protected payment requires enrollment authorization'; END IF;
 RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.hoa_payment_snapshot_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE cap integer; count integer; seq integer; expected integer;
BEGIN
 IF TG_OP='UPDATE' AND ROW(NEW."hoaRevenueShareBps",NEW."hoaShareCents",NEW."residentSavingsCents") IS DISTINCT FROM ROW(OLD."hoaRevenueShareBps",OLD."hoaShareCents",OLD."residentSavingsCents") THEN RAISE EXCEPTION 'HOA payment snapshot is immutable'; END IF;
 PERFORM 1 FROM "Community" WHERE "id"=NEW."communityId" FOR UPDATE;
 IF TG_OP='INSERT' AND NOT EXISTS(SELECT 1 FROM "Community" WHERE "id"=NEW."communityId" AND "type"='hoa' AND "hoaRevenueShareBps"=coalesce(NEW."hoaRevenueShareBps",0)) THEN RAISE EXCEPTION 'HOA rate snapshot mismatch'; END IF;
 IF TG_OP='INSERT' THEN
  IF (NEW."hoaShareCents">0 OR NEW."residentSavingsCents">0) AND NOT EXISTS(SELECT 1 FROM "ServiceVisit" v JOIN "ServiceOccurrence" o ON o."id"=v."occurrenceId" JOIN "ServiceAgreement" a ON a."id"=o."agreementId" JOIN "HoaServiceRequest" r ON r."id"=a."requestId" WHERE v."id"=NEW."visitId" AND a."id"=NEW."agreementId" AND a."communityId"=NEW."communityId" AND a."requestId"=NEW."requestId" AND a."providerUserId"=NEW."providerUserId" AND v."billingPayerUserId"=NEW."residentUserId" AND v."unitId"=NEW."unitId" AND v."allocatedVisitCents"=NEW."providerAmountCents" AND r."kind"='optional_group' AND v."status"='completed' AND v."completedAt" IS NOT NULL AND v."redoOfVisitId" IS NULL) THEN RAISE EXCEPTION 'HOA revenue requires original completed resident visit'; END IF;
  expected:=0;
  IF NEW."enrollmentAuthorizationId" IS NOT NULL THEN
   SELECT c."maximumCents",r."totalOccurrences",o."sequence" INTO cap,count,seq FROM "AgreementBillingAuthorization" a JOIN "EnrollmentBillingConsent" c ON c."id"=a."enrollmentConsentId" JOIN "HoaServiceRequest" r ON r."id"=c."requestId" JOIN "ServiceVisit" v ON v."id"=NEW."visitId" JOIN "ServiceOccurrence" o ON o."id"=v."occurrenceId" WHERE a."id"=NEW."enrollmentAuthorizationId";
   IF count>0 THEN expected:=greatest(0,cap/count+CASE WHEN seq<=cap%count THEN 1 ELSE 0 END-NEW."providerAmountCents"); END IF;
  END IF;
  IF NEW."residentSavingsCents"<>expected THEN RAISE EXCEPTION 'Resident savings snapshot mismatch'; END IF;
 END IF;
 RETURN NEW;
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
   IF NOT COALESCE(pp."accountStatus"='active' AND pp."stripeTestPayoutStatus"='active' AND pp."stripeTestAccountId"=NEW."providerAccountId",false) THEN RAISE EXCEPTION 'Original recurring provider payout account unavailable'; END IF;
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
 IF NOT EXISTS(SELECT 1 FROM "User" WHERE id=s."payerUserId" AND "isVerified" AND "stripeTestCustomerId"=s."customerId") THEN RAISE EXCEPTION 'Original payer customer mismatch'; END IF;
 SELECT * INTO pp FROM "ProviderProfile" WHERE "userId"=p."providerUserId" FOR SHARE;
 IF NOT COALESCE(pp."accountStatus"='active' AND pp."stripeTestPayoutStatus"='active' AND pp."stripeTestAccountId"=NEW."providerAccountId",false) THEN RAISE EXCEPTION 'Recurring provider account mismatch'; END IF;
 SELECT * INTO c FROM "Community" WHERE id=p."communityId" FOR UPDATE;
 IF NEW."hoaBps"<>c."hoaRevenueShareBps" THEN RAISE EXCEPTION 'Recurring HOA rate mismatch'; END IF;
 IF NEW.status<>'pending' OR NEW."stripePaymentIntentId" IS NOT NULL OR NEW."stripeChargeId" IS NOT NULL OR NEW."stripeTransferId" IS NOT NULL OR NEW."createAttemptedAt" IS NOT NULL OR NEW."confirmAttemptedAt" IS NOT NULL OR NEW."transferAttemptedAt" IS NOT NULL OR NEW."transferAmountCents" IS NOT NULL OR NEW."transferBaseProviderDebitCents" IS NOT NULL OR NEW."paidAt" IS NOT NULL OR NEW."lastRecoveryAttemptId" IS NOT NULL OR NEW."observedRefundedCents"<>0 OR NEW."observedReversedCents"<>0 OR NEW."refundedCents"<>0 OR NEW."providerReversedCents"<>0 THEN RAISE EXCEPTION 'Recurring financial identity must start unattempted'; END IF;
 RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.recurring_charge_line_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE c "RecurringCharge"; v "ServiceVisit"; s "RecurringSubscription"; o "ServiceOccurrence";
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Recurring charge lines are immutable'; END IF;
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-'refundedCents') IS DISTINCT FROM (to_jsonb(OLD)-'refundedCents') OR NEW."refundedCents"<OLD."refundedCents" THEN RAISE EXCEPTION 'Recurring line identity is immutable'; END IF;
  RETURN NEW;
 END IF;
 SELECT * INTO c FROM "RecurringCharge" WHERE id=NEW."chargeId" FOR UPDATE;
 SELECT * INTO v FROM "ServiceVisit" WHERE id=NEW."visitId";
 SELECT * INTO s FROM "RecurringSubscription" WHERE id=c."subscriptionId";
 SELECT * INTO o FROM "ServiceOccurrence" WHERE id=v."occurrenceId";
 IF c.id IS NULL OR v.id IS NULL OR v.status<>'completed' OR v."completedAt" IS NULL OR v."redoOfVisitId" IS NOT NULL OR s."acceptedAt">v."completedAt" OR s."cardVerifiedAt">v."completedAt" OR
  (v."recurringSubscriptionId",v."unitId",v."billingPayerUserId",v."recurringMonth",v."allocatedVisitCents",o."agreementId",o."recurringPlanId",o."recurringLocalDate") IS DISTINCT FROM
  (c."subscriptionId",c."unitId",c."payerUserId",c."localMonth",NEW."providerCents",c."agreementId",c."planId",NEW."localDate") OR
  NEW."feeCents"<0 OR NEW."hoaCents"<>floor(NEW."grossCents"::numeric*c."hoaBps"/10000) OR NEW."refundedCents"<>0 THEN RAISE EXCEPTION 'Recurring constituent identity mismatch'; END IF;
 IF c."monthlyBillId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "RecurringBillLine" WHERE "billId"=c."monthlyBillId" AND "visitId"=v.id AND "amountCents"=NEW."providerCents") THEN RAISE EXCEPTION 'Recurring line not in sealed bill'; END IF;
 IF c."sourceVisitId" IS NOT NULL AND c."sourceVisitId"<>v.id THEN RAISE EXCEPTION 'Recurring per-visit line mismatch'; END IF;
 RETURN NEW;
END $function$;
