-- #118: exact all-in quote. Additive.
--
-- 1. Home details (pool size, spa, lot size, stories) belong to the home and are
--    reused by every service that asks them. Only the shared details listed in
--    HOME_DETAILS (src/lib/service-templates/schema.ts) are allowed; adding one
--    needs a migration that widens the CHECK. No names, no roster data.
-- 2. Each sign-up records the fee settings it was quoted with, so a bill can
--    repeat the exact calculation even if the settings change later.

CREATE TABLE "CommunityUnitHomeDetail" (
  "unitId" TEXT NOT NULL REFERENCES "CommunityUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "detailKey" TEXT NOT NULL,
  "answerKey" TEXT NOT NULL,
  "updatedByUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("unitId", "detailKey"),
  CONSTRAINT "CommunityUnitHomeDetail_known_detail" CHECK (("detailKey", "answerKey") IN (
    ('pool_size', 'standard'), ('pool_size', 'large'),
    ('spa', 'no'), ('spa', 'yes'),
    ('lot_size', 'under_8000_sqft'), ('lot_size', 'over_8000_sqft'),
    ('stories', 'one'), ('stories', 'two')))
);

-- Nullable so the column can be added to a table that may already have rows;
-- the guard below requires both on every new sign-up and keeps them fixed.
ALTER TABLE "ServiceTemplateEnrollment"
  ADD COLUMN "feeBps" INTEGER,
  ADD COLUMN "feeMinCents" INTEGER,
  ADD CONSTRAINT "ServiceTemplateEnrollment_fee_settings" CHECK (
    COALESCE("feeBps" BETWEEN 0 AND 10000, true) AND COALESCE("feeMinCents" >= 0, true));

CREATE OR REPLACE FUNCTION bundleen_service_template_enrollment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a "ServiceAgreement"%ROWTYPE; c "ServiceAgreementRateCard"%ROWTYPE; m "CommunityMembership"%ROWTYPE;
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'Enrollments are cancelled, never deleted' USING ERRCODE = 'P1702';
  END IF;
  IF TG_OP = 'DELETE' THEN
    -- Deletes from another trigger or a cascade (account or membership deletion) pass.
    IF pg_trigger_depth() > 1 THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'Enrollments are cancelled, never deleted' USING ERRCODE = 'P1702';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD."status" = 'active' AND NEW."status" = 'cancelled' AND NEW."cancelledAt" IS NOT NULL
       AND ROW(NEW."id", NEW."agreementId", NEW."requestId", NEW."communityId", NEW."unitId", NEW."membershipId", NEW."payerUserId", NEW."answers", NEW."templateHash", NEW."joinedAt", NEW."feeBps", NEW."feeMinCents")
         IS NOT DISTINCT FROM
           ROW(OLD."id", OLD."agreementId", OLD."requestId", OLD."communityId", OLD."unitId", OLD."membershipId", OLD."payerUserId", OLD."answers", OLD."templateHash", OLD."joinedAt", OLD."feeBps", OLD."feeMinCents") THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'An enrollment can only be cancelled' USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceTemplateEnrollment_cancel_only';
  END IF;
  SELECT * INTO a FROM "ServiceAgreement" WHERE "id" = NEW."agreementId" FOR SHARE;
  SELECT * INTO c FROM "ServiceAgreementRateCard" WHERE "agreementId" = NEW."agreementId";
  SELECT * INTO m FROM "CommunityMembership" WHERE "id" = NEW."membershipId" FOR SHARE;
  IF a."id" IS NULL OR c."agreementId" IS NULL OR a."status" <> 'active' OR a."pricingBasis" <> 'rate_card'
     OR NEW."requestId" <> a."requestId" OR NEW."communityId" <> a."communityId" OR NEW."templateHash" <> c."templateHash"
     OR m."id" IS NULL OR m."status" <> 'active' OR m."userId" <> NEW."payerUserId" OR m."communityId" <> NEW."communityId"
     OR m."unitId" IS DISTINCT FROM NEW."unitId"
     OR NEW."status" <> 'active' OR NEW."cancelledAt" IS NOT NULL
     OR NEW."feeBps" IS NULL OR NEW."feeMinCents" IS NULL
     OR NOT bundleen_template_answers_valid(c."templateSnapshot", NEW."answers") THEN
    RAISE EXCEPTION 'Enrollment must be an active resident''s home joining an active awarded standard service with valid answers'
      USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceTemplateEnrollment_valid_join';
  END IF;
  RETURN NEW;
END $$;
