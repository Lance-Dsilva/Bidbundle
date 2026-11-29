CREATE OR REPLACE FUNCTION guard_referral_household_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP IN ('DELETE','TRUNCATE') THEN RAISE EXCEPTION 'First payment history cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'First household payment is immutable'; END IF;
  RETURN NEW;
 END IF;
 PERFORM 1 FROM "CommunityUnit" WHERE "id"=NEW."unitId" AND "communityId"=NEW."communityId" FOR NO KEY UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invalid first-payment household'; END IF;
 IF NEW."sourceKind"='visit' THEN
  IF NOT EXISTS (SELECT 1 FROM "StripeTestPayment" p JOIN "ServiceVisit" v ON v."id"=p."visitId"
    WHERE p."visitId"=NEW."sourceId" AND p."unitId"=NEW."unitId" AND p."communityId"=NEW."communityId"
      AND p."residentUserId"=NEW."payerUserId" AND p."status"='succeeded' AND p."amountRefundedCents"=0
      AND v."status"='completed' AND v."completedAt" IS NOT NULL AND v."redoOfVisitId" IS NULL) THEN
   RAISE EXCEPTION 'Referral earning requires completed paid service';
  END IF;
 ELSE
  IF NOT EXISTS (SELECT 1 FROM "RecurringCharge" p WHERE p."id"=NEW."sourceId" AND p."unitId"=NEW."unitId"
    AND p."communityId"=NEW."communityId" AND p."payerUserId"=NEW."payerUserId" AND p."status"='succeeded'
    AND p."paidAt" IS NOT NULL AND p."refundedCents"=0) THEN RAISE EXCEPTION 'Referral earning requires paid recurring service'; END IF;
 END IF;
 RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION guard_referral_credit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE l "NeighborReferralLink"%ROWTYPE;
BEGIN
 IF TG_OP IN ('DELETE','TRUNCATE') THEN RAISE EXCEPTION 'Referral credit history cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-ARRAY['status','sourceKind','sourceId','earnedAt','voidedAt']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','sourceKind','sourceId','earnedAt','voidedAt'])
    OR (OLD."sourceId" IS NOT NULL AND (NEW."sourceKind",NEW."sourceId",NEW."earnedAt") IS DISTINCT FROM (OLD."sourceKind",OLD."sourceId",OLD."earnedAt"))
    OR (OLD."status"='void' AND NEW IS DISTINCT FROM OLD)
    OR (OLD."status"<>'pending' AND NEW."status"='pending') THEN RAISE EXCEPTION 'Referral credit identity is immutable'; END IF;
  IF OLD."status"='pending' AND NEW."status" IN ('earned','applied') THEN
   IF NOT EXISTS (SELECT 1 FROM "ReferralHouseholdPayment" p WHERE p."unitId"=NEW."referredUnitId" AND p."communityId"=NEW."communityId"
     AND p."payerUserId"=NEW."referredUserId" AND p."sourceKind"=NEW."sourceKind" AND p."sourceId"=NEW."sourceId" AND p."recordedAt">=NEW."createdAt") THEN
    RAISE EXCEPTION 'Reward requires first paid household service after attribution'; END IF;
  END IF;
  RETURN NEW;
 END IF;
 IF NEW."status"<>'pending' OR NEW."sourceId" IS NOT NULL OR NEW."earnedAt" IS NOT NULL OR NEW."voidedAt" IS NOT NULL THEN RAISE EXCEPTION 'Credit starts pending'; END IF;
 SELECT * INTO l FROM "NeighborReferralLink" WHERE "code"=NEW."linkCode";
 IF l."code" IS NULL OR (l."requestId",l."communityId",l."referrerUserId",l."referrerUnitId") IS DISTINCT FROM (NEW."requestId",NEW."communityId",NEW."referrerUserId",NEW."referrerUnitId") THEN RAISE EXCEPTION 'Referral link identity mismatch'; END IF;
 PERFORM 1 FROM "CommunityUnit" WHERE "id"=NEW."referredUnitId" AND "communityId"=NEW."communityId" FOR NO KEY UPDATE;
 IF NOT FOUND OR EXISTS (SELECT 1 FROM "ReferralHouseholdPayment" WHERE "unitId"=NEW."referredUnitId") THEN RAISE EXCEPTION 'Household is not newly referred'; END IF;
 PERFORM 1 FROM "CommunityMembership" m JOIN "User" u ON u."id"=m."userId" JOIN "CommunityUnit" h ON h."id"=m."unitId"
 WHERE m."communityId"=NEW."communityId" AND m."userId"=NEW."referredUserId" AND m."unitId"=NEW."referredUnitId"
   AND m."status"='active' AND u."role"='homeowner' AND u."isVerified" AND h."occupancyStatus"='occupied' FOR SHARE OF m,u,h;
 IF NOT FOUND THEN RAISE EXCEPTION 'Referred resident requires a current home'; END IF;
 PERFORM 1 FROM "CommunityMembership" m JOIN "User" u ON u."id"=m."userId" JOIN "CommunityUnit" h ON h."id"=m."unitId"
 WHERE m."communityId"=NEW."communityId" AND m."userId"=NEW."referrerUserId" AND m."unitId"=NEW."referrerUnitId"
   AND m."status"='active' AND u."role"='homeowner' AND u."isVerified" AND h."occupancyStatus"='occupied' FOR SHARE OF m,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Referrer home changed'; END IF;
 IF NOT EXISTS (SELECT 1 FROM "HoaRequestParticipation" WHERE "requestId"=NEW."requestId" AND "userId"=NEW."referredUserId" AND "unitId"=NEW."referredUnitId" AND "response"='joined') THEN RAISE EXCEPTION 'Referral requires joined service'; END IF;
 IF EXISTS (SELECT 1 FROM "StripeTestPayment" WHERE "unitId"=NEW."referredUnitId" AND "status" IN ('succeeded','partially_refunded','refunded','disputed'))
   OR EXISTS (SELECT 1 FROM "RecurringCharge" WHERE "unitId"=NEW."referredUnitId" AND "paidAt" IS NOT NULL) THEN RAISE EXCEPTION 'Prior paid household is not eligible'; END IF;
 RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION guard_stripe_test_refund() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p "StripeTestPayment"%ROWTYPE; expected_reversal INTEGER;
BEGIN
 IF TG_OP IN ('DELETE','TRUNCATE') THEN RAISE EXCEPTION 'Refund audit history cannot be deleted'; END IF;
 IF TG_OP = 'UPDATE' THEN
  IF (to_jsonb(NEW)-ARRAY['state','stripeRefundId','stripeReversalId','refundAttemptedAt','reversalAttemptedAt','failureCode','creditRefundedAt','updatedAt']) IS DISTINCT FROM
     (to_jsonb(OLD)-ARRAY['state','stripeRefundId','stripeReversalId','refundAttemptedAt','reversalAttemptedAt','failureCode','creditRefundedAt','updatedAt']) OR
     (OLD."stripeRefundId" IS NOT NULL AND NEW."stripeRefundId" IS DISTINCT FROM OLD."stripeRefundId") OR
     (OLD."stripeReversalId" IS NOT NULL AND NEW."stripeReversalId" IS DISTINCT FROM OLD."stripeReversalId") OR
     (OLD."refundAttemptedAt" IS NOT NULL AND NEW."refundAttemptedAt" IS DISTINCT FROM OLD."refundAttemptedAt") OR
     (OLD."reversalAttemptedAt" IS NOT NULL AND NEW."reversalAttemptedAt" IS DISTINCT FROM OLD."reversalAttemptedAt") OR
     (OLD."state" IN ('succeeded','failed') AND NEW."state" IS DISTINCT FROM OLD."state") THEN
   RAISE EXCEPTION 'Refund identity and completed operations are immutable';
  END IF;
  IF (NEW."state" IN ('refund_pending','reversal_pending','succeeded','failed') AND NEW."stripeRefundId" IS NULL AND NOT (NEW."cashAmountCents"=0 AND NEW."creditRefundedAt" IS NOT NULL)) OR
     (NEW."state"='succeeded' AND NEW."reversalCents">0 AND NEW."stripeReversalId" IS NULL) OR
     (NEW."stripeReversalId" IS NOT NULL AND ((NEW."stripeRefundId" IS NULL AND NEW."creditRefundedAt" IS NULL) OR NEW."transferId" IS NULL OR NEW."reversalCents"=0)) OR
     (OLD."state"='reversal_pending' AND NEW."state" NOT IN ('reversal_pending','succeeded','manual_review')) THEN
   RAISE EXCEPTION 'Refund progress requires matching processor evidence';
  END IF;
  RETURN NEW;
 END IF;
 IF NEW."creditRefundedAt" IS NOT NULL THEN RAISE EXCEPTION 'Refund starts without credit restoration'; END IF;
 IF NEW."state"<>'pending' OR NEW."stripeRefundId" IS NOT NULL OR NEW."stripeReversalId" IS NOT NULL OR
    NEW."refundAttemptedAt" IS NOT NULL OR NEW."reversalAttemptedAt" IS NOT NULL THEN
  RAISE EXCEPTION 'Refund must start as an unattempted reservation';
 END IF;
 SELECT * INTO p FROM "StripeTestPayment" WHERE "visitId"=NEW."visitId" FOR UPDATE;
 IF p."status" NOT IN ('succeeded','partially_refunded') OR p."stripeChargeId" IS DISTINCT FROM NEW."chargeId" OR
    p."stripeTransferId" IS DISTINCT FROM NEW."transferId" OR p."amountRefundedCents"<>NEW."refundedBeforeCents" OR
    p."providerReversedCents"<>NEW."reversedBeforeCents" OR NEW."cumulativeRefundCents">p."amountCents" THEN
  RAISE EXCEPTION 'Refund does not match the paid balance';
 END IF;
 IF coalesce(NEW."cashAmountCents",NEW."amountCents") IS DISTINCT FROM (NEW."cumulativeRefundCents"-floor(p."referralCreditCents"::numeric*NEW."cumulativeRefundCents"/p."amountCents"))-(NEW."refundedBeforeCents"-floor(p."referralCreditCents"::numeric*NEW."refundedBeforeCents"/p."amountCents")) THEN RAISE EXCEPTION 'Refund cash allocation mismatch'; END IF;
 expected_reversal := CASE WHEN NEW."transferId" IS NULL THEN 0 ELSE
  floor(p."providerAmountCents"::numeric*NEW."cumulativeRefundCents"/p."amountCents") -
  floor(p."providerAmountCents"::numeric*NEW."refundedBeforeCents"/p."amountCents") END;
 IF NEW."reversalCents"<>expected_reversal THEN RAISE EXCEPTION 'Incorrect provider refund allocation'; END IF;
 RETURN NEW;
END; $$;


CREATE OR REPLACE FUNCTION recurring_charge_guard() RETURNS trigger LANGUAGE plpgsql AS $$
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
  IF p."billingMode"<>'monthly' OR b.id IS NULL OR (b."planId",b."subscriptionId",b."unitId",b."payerUserId",b.month,b."amountCents") IS DISTINCT FROM (p.id,s.id,s."unitId",s."payerUserId",NEW."localMonth",NEW."amountCents") THEN RAISE EXCEPTION 'Recurring sealed bill mismatch'; END IF;
 ELSE
  SELECT * INTO v FROM "ServiceVisit" WHERE id=NEW."sourceVisitId" FOR UPDATE;
  IF p."billingMode"<>'per_visit' OR v.id IS NULL OR v.status<>'completed' OR v."completedAt" IS NULL OR v."redoOfVisitId" IS NOT NULL OR
   (v."recurringSubscriptionId",v."unitId",v."billingPayerUserId",v."recurringMonth",v."allocatedVisitCents") IS DISTINCT FROM (s.id,s."unitId",s."payerUserId",NEW."localMonth",NEW."amountCents") THEN RAISE EXCEPTION 'Recurring per-visit source mismatch'; END IF;
 END IF;
 PERFORM id FROM "User" WHERE id=s."payerUserId" FOR SHARE;
 IF NOT EXISTS(SELECT 1 FROM "User" WHERE id=s."payerUserId" AND "isVerified" AND "stripeTestCustomerId"=s."customerId") THEN RAISE EXCEPTION 'Original payer customer mismatch'; END IF;
 SELECT * INTO pp FROM "ProviderProfile" WHERE "userId"=p."providerUserId" FOR SHARE;
 IF NOT COALESCE(pp."accountStatus"='active' AND pp."stripeTestPayoutStatus"='active' AND pp."stripeTestAccountId"=NEW."providerAccountId",false) THEN RAISE EXCEPTION 'Recurring provider account mismatch'; END IF;
 SELECT * INTO c FROM "Community" WHERE id=p."communityId" FOR UPDATE;
 IF NEW."hoaBps"<>c."hoaRevenueShareBps" THEN RAISE EXCEPTION 'Recurring HOA rate mismatch'; END IF;
 IF NEW.status<>'pending' OR NEW."stripePaymentIntentId" IS NOT NULL OR NEW."stripeChargeId" IS NOT NULL OR NEW."stripeTransferId" IS NOT NULL OR NEW."createAttemptedAt" IS NOT NULL OR NEW."confirmAttemptedAt" IS NOT NULL OR NEW."transferAttemptedAt" IS NOT NULL OR NEW."transferAmountCents" IS NOT NULL OR NEW."transferBaseProviderDebitCents" IS NOT NULL OR NEW."paidAt" IS NOT NULL OR NEW."lastRecoveryAttemptId" IS NOT NULL OR NEW."observedRefundedCents"<>0 OR NEW."observedReversedCents"<>0 OR NEW."refundedCents"<>0 OR NEW."providerReversedCents"<>0 THEN RAISE EXCEPTION 'Recurring financial identity must start unattempted'; END IF;
 RETURN NEW;
END $$;


CREATE OR REPLACE FUNCTION recurring_refund_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c "RecurringCharge"; l "RecurringChargeLine"; u "User"; a "AdminAccessGrant"; pd integer; hd integer; visit_id text;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Recurring refund audit cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  SELECT * INTO c FROM "RecurringCharge" WHERE id=NEW."chargeId" FOR UPDATE;
  PERFORM id FROM "Community" WHERE id=c."communityId" FOR UPDATE;
  IF (to_jsonb(NEW)-ARRAY['status','stripeRefundId','stripeReversalId','refundAttemptedAt','reversalAttemptedAt','creditRefundedAt','updatedAt']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','stripeRefundId','stripeReversalId','refundAttemptedAt','reversalAttemptedAt','creditRefundedAt','updatedAt']) OR
   (OLD."stripeRefundId" IS NOT NULL AND NEW."stripeRefundId" IS DISTINCT FROM OLD."stripeRefundId") OR (OLD."stripeReversalId" IS NOT NULL AND NEW."stripeReversalId" IS DISTINCT FROM OLD."stripeReversalId") OR
   (OLD."refundAttemptedAt" IS NOT NULL AND NEW."refundAttemptedAt" IS DISTINCT FROM OLD."refundAttemptedAt") OR (OLD."reversalAttemptedAt" IS NOT NULL AND NEW."reversalAttemptedAt" IS DISTINCT FROM OLD."reversalAttemptedAt") OR (OLD.status='succeeded' AND NEW.status<>'succeeded') THEN RAISE EXCEPTION 'Recurring refund identity is immutable'; END IF;
  IF OLD."refundAttemptedAt" IS NULL AND NEW."refundAttemptedAt" IS NOT NULL THEN NEW."refundAttemptedAt":=clock_timestamp(); END IF;
  IF OLD."reversalAttemptedAt" IS NULL AND NEW."reversalAttemptedAt" IS NOT NULL THEN NEW."reversalAttemptedAt":=clock_timestamp(); END IF;
  RETURN NEW;
 END IF;
 FOR visit_id IN SELECT "visitId" FROM "RecurringChargeLine" WHERE "chargeId"=NEW."chargeId" ORDER BY "visitId" LOOP
  PERFORM id FROM "ServiceVisit" WHERE id=visit_id FOR UPDATE;
 END LOOP;
 SELECT * INTO c FROM "RecurringCharge" WHERE id=NEW."chargeId" FOR UPDATE;
 SELECT * INTO l FROM "RecurringChargeLine" WHERE id=NEW."lineId";
 SELECT * INTO u FROM "User" WHERE id=NEW."actorUserId" FOR SHARE;
 SELECT * INTO a FROM "AdminAccessGrant" WHERE "userId"=NEW."actorUserId" FOR SHARE;
 IF NOT COALESCE(u.role='admin' AND u."isVerified" AND a.status='active' AND a.level='owner' AND NOT a."isStaffAccount" AND a.email=lower(u.email),false) THEN RAISE EXCEPTION 'Verified owner required'; END IF;
 IF c.id IS NULL OR l.id IS NULL OR l."chargeId"<>c.id OR c.status NOT IN('succeeded','partially_refunded') OR (c."cashAmountCents"=0 AND c."creditSettledAt" IS NOT NULL) IS NOT TRUE AND (c."stripeChargeId" IS NULL OR c."stripePaymentIntentId" IS NULL) OR c."reconciliationHoldReason" IS NOT NULL OR (c."transferAttemptedAt" IS NOT NULL AND c."stripeTransferId" IS NULL) OR NEW."amountCents"<1 OR NEW."previousLineRefundCents"<>l."refundedCents" OR NEW."amountCents">l."grossCents"-l."refundedCents" THEN RAISE EXCEPTION 'Recurring refund source or balance mismatch'; END IF;
 PERFORM id FROM "Community" WHERE id=c."communityId" FOR UPDATE;
 pd:=floor(l."providerCents"::numeric*(l."refundedCents"+NEW."amountCents")/l."grossCents")-floor(l."providerCents"::numeric*l."refundedCents"/l."grossCents");
 hd:=floor(l."hoaCents"::numeric*(l."refundedCents"+NEW."amountCents")/l."grossCents")-floor(l."hoaCents"::numeric*l."refundedCents"/l."grossCents");
 IF coalesce(NEW."cashAmountCents",NEW."amountCents") IS DISTINCT FROM (c."refundedCents"+NEW."amountCents"-floor(c."referralCreditCents"::numeric*(c."refundedCents"+NEW."amountCents")/c."amountCents"))-(c."refundedCents"-floor(c."referralCreditCents"::numeric*c."refundedCents"/c."amountCents")) THEN RAISE EXCEPTION 'Recurring refund cash allocation mismatch'; END IF;
 IF NEW."providerDebitCents"<>pd OR NEW."hoaDebitCents"<>hd OR NEW."providerReversalCents"<>(CASE WHEN c."stripeTransferId" IS NULL THEN 0 ELSE pd END) OR NEW.status<>'pending' OR NEW."stripeRefundId" IS NOT NULL OR NEW."stripeReversalId" IS NOT NULL OR NEW."refundAttemptedAt" IS NOT NULL OR NEW."reversalAttemptedAt" IS NOT NULL THEN RAISE EXCEPTION 'Recurring refund allocation or initial state mismatch'; END IF;
 RETURN NEW;
END $$;


ALTER TABLE "RecurringCharge" DROP CONSTRAINT recurring_charge_state;
ALTER TABLE "RecurringChargeRefund" DROP CONSTRAINT recurring_refund_state;
ALTER TABLE "RecurringCharge" ADD CONSTRAINT recurring_charge_state CHECK (
 status IN('pending','processing','succeeded','failed','requires_action','partially_refunded','refunded','disputed','canceled') AND
 (status NOT IN('succeeded','partially_refunded','refunded') OR (("stripePaymentIntentId" IS NOT NULL AND "stripeChargeId" IS NOT NULL OR "cashAmountCents"=0 AND "creditSettledAt" IS NOT NULL AND "stripeTransferId" IS NOT NULL) AND "paidAt" IS NOT NULL)) AND
 ("stripeChargeId" IS NULL OR "stripePaymentIntentId" IS NOT NULL) AND "providerReversedCents">=0 AND "observedRefundedCents">=0 AND "observedReversedCents">=0 AND
 ("transferAmountCents" IS NULL OR "providerReversedCents"<="transferAmountCents") AND
 ("amountCents">=50 OR "reconciliationHoldReason" IS NOT NULL)
);
ALTER TABLE "RecurringChargeRefund" ADD CONSTRAINT recurring_refund_state CHECK (
 reason IN('service_quality','duplicate','requested_by_customer') AND status IN('pending','reversal_pending','succeeded','reconciliation_required') AND
 "amountCents">0 AND "previousLineRefundCents">=0 AND "providerDebitCents">=0 AND "hoaDebitCents">=0 AND "providerReversalCents" BETWEEN 0 AND "providerDebitCents" AND
 (status NOT IN('reversal_pending','succeeded') OR (("stripeRefundId" IS NOT NULL AND "refundAttemptedAt" IS NOT NULL) OR "cashAmountCents"=0 AND "creditRefundedAt" IS NOT NULL)) AND
 (status<>'succeeded' OR "providerReversalCents"=0 OR ("stripeReversalId" IS NOT NULL AND "reversalAttemptedAt" IS NOT NULL))
);

