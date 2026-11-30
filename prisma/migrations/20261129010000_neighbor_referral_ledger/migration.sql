CREATE TABLE "NeighborReferralLink" (
 "code" TEXT PRIMARY KEY CHECK ("code" ~ '^[A-Za-z0-9_-]{32}$'),
 "requestId" TEXT NOT NULL REFERENCES "HoaServiceRequest"("id") ON DELETE RESTRICT,
 "communityId" TEXT NOT NULL REFERENCES "Community"("id") ON DELETE RESTRICT,
 "referrerUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "referrerUnitId" TEXT NOT NULL REFERENCES "CommunityUnit"("id") ON DELETE RESTRICT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("requestId", "referrerUserId")
);
CREATE TABLE "ReferralCredit" (
 "id" TEXT PRIMARY KEY,
 "linkCode" TEXT NOT NULL REFERENCES "NeighborReferralLink"("code") ON DELETE RESTRICT,
 "requestId" TEXT NOT NULL REFERENCES "HoaServiceRequest"("id") ON DELETE RESTRICT,
 "communityId" TEXT NOT NULL REFERENCES "Community"("id") ON DELETE RESTRICT,
 "referrerUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "referrerUnitId" TEXT NOT NULL REFERENCES "CommunityUnit"("id") ON DELETE RESTRICT,
 "referredUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "referredUnitId" TEXT NOT NULL UNIQUE REFERENCES "CommunityUnit"("id") ON DELETE RESTRICT,
 "amountCents" INTEGER NOT NULL CHECK ("amountCents" BETWEEN 1 AND 100000),
 "status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending','earned','applied','void')),
 "sourceKind" TEXT CHECK ("sourceKind" IN ('visit','recurring')), "sourceId" TEXT,
 "earnedAt" TIMESTAMP(3), "voidedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("referrerUserId"<>"referredUserId" AND "referrerUnitId"<>"referredUnitId"),
 CHECK (("sourceKind" IS NULL)=("sourceId" IS NULL)),
 CHECK (("earnedAt" IS NULL)=("sourceId" IS NULL)),
 CHECK (("status"='void')=("voidedAt" IS NOT NULL)),
 CHECK ("status" NOT IN ('earned','applied') OR "earnedAt" IS NOT NULL)
);
CREATE INDEX "ReferralCredit_referrerUserId_communityId_status_idx" ON "ReferralCredit"("referrerUserId","communityId","status");
CREATE TABLE "ReferralCreditApplication" (
 "id" TEXT PRIMARY KEY, "sourceKind" TEXT NOT NULL CHECK ("sourceKind" IN ('visit','recurring')), "sourceId" TEXT NOT NULL,
 "payerUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "communityId" TEXT NOT NULL REFERENCES "Community"("id") ON DELETE RESTRICT,
 "grossCents" INTEGER NOT NULL CHECK ("grossCents">=50),
 "creditCents" INTEGER NOT NULL CHECK ("creditCents">0 AND "creditCents"<="grossCents"),
 "cashCents" INTEGER NOT NULL CHECK ("cashCents"="grossCents"-"creditCents" AND ("cashCents"=0 OR "cashCents">=50)),
 "status" TEXT NOT NULL DEFAULT 'reserved' CHECK ("status" IN ('reserved','settled','released')),
 "refundedGrossCents" INTEGER NOT NULL DEFAULT 0 CHECK ("refundedGrossCents" BETWEEN 0 AND "grossCents"),
 "refundedCashCents" INTEGER NOT NULL DEFAULT 0 CHECK ("refundedCashCents" BETWEEN 0 AND "cashCents"),
 "restoredCreditCents" INTEGER NOT NULL DEFAULT 0 CHECK ("restoredCreditCents" BETWEEN 0 AND "creditCents"),
 "settledAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("sourceKind","sourceId"),
 CHECK ("restoredCreditCents"=floor("creditCents"::numeric*"refundedGrossCents"/"grossCents")),
 CHECK ("refundedCashCents"="refundedGrossCents"-"restoredCreditCents"),
 CHECK (("status"='settled')=("settledAt" IS NOT NULL))
);
CREATE TABLE "ReferralCreditAllocation" (
 "applicationId" TEXT NOT NULL REFERENCES "ReferralCreditApplication"("id") ON DELETE RESTRICT,
 "creditId" TEXT NOT NULL REFERENCES "ReferralCredit"("id") ON DELETE RESTRICT,
 "amountCents" INTEGER NOT NULL CHECK ("amountCents">0),
 "restoredCents" INTEGER NOT NULL DEFAULT 0 CHECK ("restoredCents" BETWEEN 0 AND "amountCents"),
 PRIMARY KEY ("applicationId","creditId")
);
CREATE TABLE "ReferralHouseholdPayment" (
 "unitId" TEXT PRIMARY KEY REFERENCES "CommunityUnit"("id") ON DELETE RESTRICT,
 "communityId" TEXT NOT NULL REFERENCES "Community"("id") ON DELETE RESTRICT,
 "payerUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "sourceKind" TEXT NOT NULL CHECK ("sourceKind" IN ('visit','recurring')), "sourceId" TEXT NOT NULL,
 "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("sourceKind","sourceId","unitId")
);

CREATE FUNCTION guard_neighbor_referral_link() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP IN ('DELETE','TRUNCATE') THEN RAISE EXCEPTION 'Referral history cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'Referral identity is immutable'; END IF;
  RETURN NEW;
 END IF;
 IF NOT EXISTS (SELECT 1 FROM "HoaServiceRequest" r JOIN "Community" c ON c."id"=r."communityId"
    JOIN "RequestPublicShare" s ON s."requestId"=r."id" JOIN "CommunityPublicShare" cs ON cs."communityId"=c."id"
    WHERE r."id"=NEW."requestId" AND r."communityId"=NEW."communityId" AND r."kind"='optional_group'
      AND r."status"='collecting_interest' AND r."participantsLockedAt" IS NULL AND s."enabled"
      AND c."type"='hoa' AND c."status"='active' AND (r."enrollmentClosesAt" IS NULL OR r."enrollmentClosesAt">CURRENT_TIMESTAMP)) THEN
  RAISE EXCEPTION 'Referral requires an open shared request';
 END IF;
 PERFORM 1 FROM "CommunityMembership" m JOIN "User" u ON u."id"=m."userId" JOIN "CommunityUnit" h ON h."id"=m."unitId"
 WHERE m."communityId"=NEW."communityId" AND m."userId"=NEW."referrerUserId" AND m."unitId"=NEW."referrerUnitId"
   AND m."status"='active' AND u."role"='homeowner' AND u."isVerified" AND h."occupancyStatus"='occupied' FOR SHARE OF m,u,h;
 IF NOT FOUND THEN RAISE EXCEPTION 'Referral requires a verified current home'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER "NeighborReferralLink_guard" BEFORE INSERT OR UPDATE OR DELETE ON "NeighborReferralLink" FOR EACH ROW EXECUTE FUNCTION guard_neighbor_referral_link();
CREATE TRIGGER "NeighborReferralLink_no_truncate" BEFORE TRUNCATE ON "NeighborReferralLink" FOR EACH STATEMENT EXECUTE FUNCTION guard_neighbor_referral_link();

CREATE FUNCTION guard_referral_household_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP IN ('DELETE','TRUNCATE') THEN RAISE EXCEPTION 'First payment history cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'First household payment is immutable'; END IF;
  RETURN NEW;
 END IF;
 PERFORM 1 FROM "CommunityUnit" WHERE "id"=NEW."unitId" AND "communityId"=NEW."communityId" FOR UPDATE;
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
CREATE TRIGGER "ReferralHouseholdPayment_guard" BEFORE INSERT OR UPDATE OR DELETE ON "ReferralHouseholdPayment" FOR EACH ROW EXECUTE FUNCTION guard_referral_household_payment();
CREATE TRIGGER "ReferralHouseholdPayment_no_truncate" BEFORE TRUNCATE ON "ReferralHouseholdPayment" FOR EACH STATEMENT EXECUTE FUNCTION guard_referral_household_payment();

CREATE FUNCTION guard_referral_credit() RETURNS trigger LANGUAGE plpgsql AS $$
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
   AND m."status"='active' AND u."role"='homeowner' AND u."isVerified" AND h."occupancyStatus"='occupied' FOR SHARE OF m,u,h;
 IF NOT FOUND THEN RAISE EXCEPTION 'Referrer home changed'; END IF;
 IF NOT EXISTS (SELECT 1 FROM "HoaRequestParticipation" WHERE "requestId"=NEW."requestId" AND "userId"=NEW."referredUserId" AND "unitId"=NEW."referredUnitId" AND "response"='joined') THEN RAISE EXCEPTION 'Referral requires joined service'; END IF;
 IF EXISTS (SELECT 1 FROM "StripeTestPayment" WHERE "unitId"=NEW."referredUnitId" AND "status" IN ('succeeded','partially_refunded','refunded','disputed'))
   OR EXISTS (SELECT 1 FROM "RecurringCharge" WHERE "unitId"=NEW."referredUnitId" AND "paidAt" IS NOT NULL) THEN RAISE EXCEPTION 'Prior paid household is not eligible'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER "ReferralCredit_guard" BEFORE INSERT OR UPDATE OR DELETE ON "ReferralCredit" FOR EACH ROW EXECUTE FUNCTION guard_referral_credit();
CREATE TRIGGER "ReferralCredit_no_truncate" BEFORE TRUNCATE ON "ReferralCredit" FOR EACH STATEMENT EXECUTE FUNCTION guard_referral_credit();

CREATE FUNCTION guard_referral_application() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP IN ('DELETE','TRUNCATE') THEN RAISE EXCEPTION 'Referral payment history cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-ARRAY['status','refundedGrossCents','refundedCashCents','restoredCreditCents','settledAt']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','refundedGrossCents','refundedCashCents','restoredCreditCents','settledAt'])
    OR (OLD."settledAt" IS NOT NULL AND NEW."settledAt" IS DISTINCT FROM OLD."settledAt")
    OR (OLD."status"<>'reserved' AND NEW."status"<>OLD."status") OR NEW."refundedGrossCents"<OLD."refundedGrossCents"
    OR (NEW."status"<>'settled' AND NEW."refundedGrossCents"<>0) THEN RAISE EXCEPTION 'Referral payment identity is immutable'; END IF;
 ELSE
  IF NEW."status"<>'reserved' OR NEW."settledAt" IS NOT NULL OR NEW."refundedGrossCents"<>0 THEN RAISE EXCEPTION 'Referral application starts reserved'; END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER "ReferralCreditApplication_guard" BEFORE INSERT OR UPDATE OR DELETE ON "ReferralCreditApplication" FOR EACH ROW EXECUTE FUNCTION guard_referral_application();
CREATE TRIGGER "ReferralCreditApplication_no_truncate" BEFORE TRUNCATE ON "ReferralCreditApplication" FOR EACH STATEMENT EXECUTE FUNCTION guard_referral_application();
CREATE FUNCTION guard_referral_allocation() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c "ReferralCredit"%ROWTYPE; a "ReferralCreditApplication"%ROWTYPE; spent BIGINT;
BEGIN
 IF TG_OP IN ('DELETE','TRUNCATE') THEN RAISE EXCEPTION 'Referral allocation history cannot be deleted'; END IF;
 SELECT * INTO c FROM "ReferralCredit" WHERE "id"=NEW."creditId" FOR UPDATE;
 SELECT * INTO a FROM "ReferralCreditApplication" WHERE "id"=NEW."applicationId";
 IF c."referrerUserId" IS DISTINCT FROM a."payerUserId" OR c."communityId" IS DISTINCT FROM a."communityId" THEN RAISE EXCEPTION 'Foreign referral credit'; END IF;
 IF TG_OP='UPDATE' THEN
  IF (NEW."applicationId",NEW."creditId",NEW."amountCents") IS DISTINCT FROM (OLD."applicationId",OLD."creditId",OLD."amountCents") OR NEW."restoredCents"<OLD."restoredCents" OR a."status"<>'settled' THEN RAISE EXCEPTION 'Referral allocation identity is immutable'; END IF;
 ELSE
  IF c."status" NOT IN ('earned','applied') OR a."status"<>'reserved' OR NEW."restoredCents"<>0 THEN RAISE EXCEPTION 'Only earned referral credit can be reserved'; END IF;
  SELECT coalesce(sum(x."amountCents"-x."restoredCents"),0) INTO spent FROM "ReferralCreditAllocation" x JOIN "ReferralCreditApplication" p ON p."id"=x."applicationId" WHERE x."creditId"=c."id" AND p."status"<>'released';
  IF spent+NEW."amountCents">c."amountCents" THEN RAISE EXCEPTION 'Referral credit is already reserved or spent'; END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER "ReferralCreditAllocation_guard" BEFORE INSERT OR UPDATE OR DELETE ON "ReferralCreditAllocation" FOR EACH ROW EXECUTE FUNCTION guard_referral_allocation();
CREATE TRIGGER "ReferralCreditAllocation_no_truncate" BEFORE TRUNCATE ON "ReferralCreditAllocation" FOR EACH STATEMENT EXECUTE FUNCTION guard_referral_allocation();
CREATE FUNCTION check_referral_application_totals() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE application_id TEXT; a "ReferralCreditApplication"%ROWTYPE; amount_total BIGINT; restored_total BIGINT;
BEGIN
 application_id:=CASE WHEN TG_TABLE_NAME='ReferralCreditApplication' THEN to_jsonb(NEW)->>'id' ELSE to_jsonb(NEW)->>'applicationId' END;
 SELECT * INTO a FROM "ReferralCreditApplication" WHERE "id"=application_id;
 SELECT coalesce(sum("amountCents"),0),coalesce(sum("restoredCents"),0) INTO amount_total,restored_total FROM "ReferralCreditAllocation" WHERE "applicationId"=application_id;
 IF amount_total<>a."creditCents" OR restored_total<>a."restoredCreditCents" THEN RAISE EXCEPTION 'Referral application allocations do not reconcile'; END IF;
 RETURN NULL;
END; $$;
CREATE CONSTRAINT TRIGGER "ReferralCreditApplication_totals" AFTER INSERT OR UPDATE ON "ReferralCreditApplication" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_referral_application_totals();
CREATE CONSTRAINT TRIGGER "ReferralCreditAllocation_totals" AFTER INSERT OR UPDATE ON "ReferralCreditAllocation" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_referral_application_totals();
