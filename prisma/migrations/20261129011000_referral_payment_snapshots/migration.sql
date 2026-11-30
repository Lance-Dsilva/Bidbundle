ALTER TABLE "StripeTestPayment" ADD COLUMN "cashAmountCents" INTEGER, ADD COLUMN "referralCreditCents" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "creditSettledAt" TIMESTAMP(3);
ALTER TABLE "RecurringCharge" ADD COLUMN "cashAmountCents" INTEGER, ADD COLUMN "referralCreditCents" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "creditSettledAt" TIMESTAMP(3);
ALTER TABLE "StripeTestRefund" ADD COLUMN "cashAmountCents" INTEGER, ADD COLUMN "creditAmountCents" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "creditRefundedAt" TIMESTAMP(3), ALTER COLUMN "chargeId" DROP NOT NULL;
ALTER TABLE "RecurringChargeRefund" ADD COLUMN "cashAmountCents" INTEGER, ADD COLUMN "creditAmountCents" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "creditRefundedAt" TIMESTAMP(3);
ALTER TABLE "StripeTestPayment" ADD CONSTRAINT "referral_payment_cents" CHECK (
 "referralCreditCents" BETWEEN 0 AND "amountCents" AND coalesce("cashAmountCents","amountCents")="amountCents"-"referralCreditCents"
 AND (coalesce("cashAmountCents","amountCents")=0 OR coalesce("cashAmountCents","amountCents")>=50)
 AND ("creditSettledAt" IS NULL OR ("cashAmountCents"=0 AND "stripePaymentIntentId" IS NULL AND "stripeChargeId" IS NULL)));
ALTER TABLE "RecurringCharge" ADD CONSTRAINT "referral_recurring_cents" CHECK (
 "referralCreditCents" BETWEEN 0 AND "amountCents" AND coalesce("cashAmountCents","amountCents")="amountCents"-"referralCreditCents"
 AND ("creditSettledAt" IS NULL OR ("cashAmountCents"=0 AND "stripePaymentIntentId" IS NULL AND "stripeChargeId" IS NULL)));
ALTER TABLE "StripeTestRefund" ADD CONSTRAINT "referral_refund_cents" CHECK ("creditAmountCents" BETWEEN 0 AND "amountCents" AND coalesce("cashAmountCents","amountCents")="amountCents"-"creditAmountCents" AND ("creditRefundedAt" IS NULL OR "cashAmountCents"=0));
ALTER TABLE "RecurringChargeRefund" ADD CONSTRAINT "referral_recurring_refund_cents" CHECK ("creditAmountCents" BETWEEN 0 AND "amountCents" AND coalesce("cashAmountCents","amountCents")="amountCents"-"creditAmountCents" AND ("creditRefundedAt" IS NULL OR "cashAmountCents"=0));

CREATE FUNCTION referral_source_snapshot(kind TEXT, source_id TEXT) RETURNS JSONB LANGUAGE plpgsql STABLE AS $$
DECLARE result JSONB;
BEGIN
 IF kind='visit' THEN
  SELECT jsonb_build_object('payer',p."residentUserId",'community',p."communityId",'gross',p."amountCents",'cash',coalesce(p."cashAmountCents",p."amountCents"),'credit',p."referralCreditCents",'refund',p."amountRefundedCents",'status',p."status",'paid',p."stripeChargeId" IS NOT NULL OR p."creditSettledAt" IS NOT NULL)
  INTO result FROM "StripeTestPayment" p JOIN "ServiceVisit" v ON v."id"=p."visitId" WHERE p."visitId"=source_id AND v."status"='completed' AND v."completedAt" IS NOT NULL AND v."redoOfVisitId" IS NULL;
 ELSIF kind='recurring' THEN
  SELECT jsonb_build_object('payer',p."payerUserId",'community',p."communityId",'gross',p."amountCents",'cash',coalesce(p."cashAmountCents",p."amountCents"),'credit',p."referralCreditCents",'refund',p."refundedCents",'status',p."status",'paid',p."paidAt" IS NOT NULL AND (p."stripeChargeId" IS NOT NULL OR p."creditSettledAt" IS NOT NULL))
  INTO result FROM "RecurringCharge" p WHERE p."id"=source_id;
 END IF;
 RETURN result;
END; $$;
CREATE OR REPLACE FUNCTION check_referral_application_totals() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE application_id TEXT; a "ReferralCreditApplication"%ROWTYPE; amount_total BIGINT; restored_total BIGINT; source JSONB;
BEGIN
 application_id:=CASE WHEN TG_TABLE_NAME='ReferralCreditApplication' THEN to_jsonb(NEW)->>'id' ELSE to_jsonb(NEW)->>'applicationId' END;
 SELECT * INTO a FROM "ReferralCreditApplication" WHERE "id"=application_id;
 SELECT coalesce(sum("amountCents"),0),coalesce(sum("restoredCents"),0) INTO amount_total,restored_total FROM "ReferralCreditAllocation" WHERE "applicationId"=application_id;
 IF amount_total<>a."creditCents" OR restored_total<>a."restoredCreditCents" THEN RAISE EXCEPTION 'Referral application allocations do not reconcile'; END IF;
 source:=referral_source_snapshot(a."sourceKind",a."sourceId");
 IF source IS NULL OR source->>'payer' IS DISTINCT FROM a."payerUserId" OR source->>'community' IS DISTINCT FROM a."communityId" OR (source->>'gross')::integer<>a."grossCents" OR (source->>'cash')::integer<>a."cashCents" OR (source->>'credit')::integer<>a."creditCents" THEN RAISE EXCEPTION 'Referral application requires matching payment source'; END IF;
 IF a."status"='released' THEN RAISE EXCEPTION 'Reserved credits cannot be released while payment ownership remains'; END IF;
 IF a."status"='settled' AND (NOT (source->>'paid')::boolean OR source->>'status' NOT IN ('succeeded','partially_refunded','refunded','disputed')) THEN RAISE EXCEPTION 'Credit settlement requires authoritative payment'; END IF;
 IF a."refundedGrossCents"<>(source->>'refund')::integer THEN RAISE EXCEPTION 'Credit restoration requires authoritative refund'; END IF;
 RETURN NULL;
END; $$;
CREATE FUNCTION check_referral_payment_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE kind TEXT; source_id TEXT; a "ReferralCreditApplication"%ROWTYPE;
BEGIN
 kind:=CASE WHEN TG_TABLE_NAME='StripeTestPayment' THEN 'visit' ELSE 'recurring' END;
 source_id:=CASE WHEN kind='visit' THEN to_jsonb(NEW)->>'visitId' ELSE to_jsonb(NEW)->>'id' END;
 IF NEW."referralCreditCents"=0 THEN RETURN NULL; END IF;
 SELECT * INTO a FROM "ReferralCreditApplication" WHERE "sourceKind"=kind AND "sourceId"=source_id;
 IF a."id" IS NULL OR a."grossCents"<>NEW."amountCents" OR a."creditCents"<>NEW."referralCreditCents" OR a."cashCents" IS DISTINCT FROM NEW."cashAmountCents" THEN RAISE EXCEPTION 'Discounted payment requires reserved credit allocations'; END IF;
 IF NEW."status" IN ('succeeded','partially_refunded','refunded','disputed') AND a."status"<>'settled' THEN RAISE EXCEPTION 'Paid credit application must be settled atomically'; END IF;
 RETURN NULL;
END; $$;
CREATE CONSTRAINT TRIGGER "StripeTestPayment_referral_source" AFTER INSERT OR UPDATE ON "StripeTestPayment" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_referral_payment_snapshot();
CREATE CONSTRAINT TRIGGER "RecurringCharge_referral_source" AFTER INSERT OR UPDATE ON "RecurringCharge" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_referral_payment_snapshot();
CREATE FUNCTION guard_referral_payment_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND (NEW."cashAmountCents",NEW."referralCreditCents") IS DISTINCT FROM (OLD."cashAmountCents",OLD."referralCreditCents") THEN RAISE EXCEPTION 'Payment credit allocation is immutable'; END IF;
 IF TG_OP='UPDATE' AND OLD."creditSettledAt" IS NOT NULL AND NEW."creditSettledAt" IS DISTINCT FROM OLD."creditSettledAt" THEN RAISE EXCEPTION 'Credit settlement time is immutable'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER "StripeTestPayment_referral_immutable" BEFORE UPDATE ON "StripeTestPayment" FOR EACH ROW EXECUTE FUNCTION guard_referral_payment_snapshot();
CREATE TRIGGER "RecurringCharge_referral_immutable" BEFORE UPDATE ON "RecurringCharge" FOR EACH ROW EXECUTE FUNCTION guard_referral_payment_snapshot();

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
 PERFORM 1 FROM "CommunityUnit" WHERE "id"=NEW."referredUnitId" AND "communityId"=NEW."communityId" FOR UPDATE;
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
