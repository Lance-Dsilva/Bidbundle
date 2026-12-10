-- #122 part 2: residents join an awarded standard service (rate-card agreement).
-- Additive: one new table and its guard. Joining charges nothing; billing is part 3.
--
-- One active enrollment per home per agreement. Answers must match the awarded
-- template's price questions exactly. Rows only change from active to cancelled.
-- Direct deletes are refused; deletes fired by another trigger or a foreign-key
-- cascade (membership or account deletion) are allowed, as elsewhere. When a
-- membership stops being active or moves to another home, its enrollments are
-- cancelled so they stop counting toward the group and cannot be billed.

CREATE TABLE "ServiceTemplateEnrollment" (
  "id" TEXT PRIMARY KEY,
  "agreementId" TEXT NOT NULL REFERENCES "ServiceAgreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "requestId" TEXT NOT NULL,
  "communityId" TEXT NOT NULL,
  "unitId" TEXT NOT NULL REFERENCES "CommunityUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "membershipId" TEXT NOT NULL REFERENCES "CommunityMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "payerUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "answers" JSONB NOT NULL,
  "templateHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'active',
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cancelledAt" TIMESTAMP(3),
  CONSTRAINT "ServiceTemplateEnrollment_status" CHECK (
    ("status" = 'active' AND "cancelledAt" IS NULL) OR ("status" = 'cancelled' AND "cancelledAt" IS NOT NULL))
);
CREATE UNIQUE INDEX "ServiceTemplateEnrollment_one_active_per_home"
  ON "ServiceTemplateEnrollment"("agreementId", "unitId") WHERE "status" = 'active';
CREATE INDEX "ServiceTemplateEnrollment_agreement_status" ON "ServiceTemplateEnrollment"("agreementId", "status");
CREATE INDEX "ServiceTemplateEnrollment_payer" ON "ServiceTemplateEnrollment"("payerUserId", "status");

-- True when answers has exactly one valid answer for each price question of the template.
CREATE FUNCTION bundleen_template_answers_valid(template JSONB, answers JSONB) RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_typeof(answers) = 'object'
    AND jsonb_typeof(template->'priceQuestions') = 'array'
    AND (SELECT count(*) FROM jsonb_object_keys(answers)) = jsonb_array_length(template->'priceQuestions')
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(template->'priceQuestions') q
      WHERE NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(q->'answers') a
        WHERE jsonb_typeof(answers->(q->>'key')) = 'string' AND a->>'key' = answers->>(q->>'key')))
$$;

CREATE FUNCTION bundleen_service_template_enrollment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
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
       AND ROW(NEW."id", NEW."agreementId", NEW."requestId", NEW."communityId", NEW."unitId", NEW."membershipId", NEW."payerUserId", NEW."answers", NEW."templateHash", NEW."joinedAt")
         IS NOT DISTINCT FROM
           ROW(OLD."id", OLD."agreementId", OLD."requestId", OLD."communityId", OLD."unitId", OLD."membershipId", OLD."payerUserId", OLD."answers", OLD."templateHash", OLD."joinedAt") THEN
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
     OR NOT bundleen_template_answers_valid(c."templateSnapshot", NEW."answers") THEN
    RAISE EXCEPTION 'Enrollment must be an active resident''s home joining an active awarded standard service with valid answers'
      USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceTemplateEnrollment_valid_join';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "ServiceTemplateEnrollment_guard" BEFORE INSERT OR UPDATE OR DELETE ON "ServiceTemplateEnrollment"
  FOR EACH ROW EXECUTE FUNCTION bundleen_service_template_enrollment_guard();
CREATE TRIGGER "ServiceTemplateEnrollment_no_truncate" BEFORE TRUNCATE ON "ServiceTemplateEnrollment"
  FOR EACH STATEMENT EXECUTE FUNCTION bundleen_service_template_enrollment_guard();

-- A resident who leaves (membership no longer active) or moves to another home
-- stops being enrolled for the old home.
CREATE FUNCTION bundleen_cancel_enrollments_on_membership_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "ServiceTemplateEnrollment" SET "status" = 'cancelled', "cancelledAt" = CURRENT_TIMESTAMP
  WHERE "membershipId" = NEW."id" AND "status" = 'active'
    AND (NEW."status" <> 'active' OR NEW."unitId" IS DISTINCT FROM "unitId");
  RETURN NEW;
END $$;
CREATE TRIGGER "CommunityMembership_cancel_service_enrollments" AFTER UPDATE OF "status", "unitId" ON "CommunityMembership"
  FOR EACH ROW WHEN (OLD."status" IS DISTINCT FROM NEW."status" OR OLD."unitId" IS DISTINCT FROM NEW."unitId")
  EXECUTE FUNCTION bundleen_cancel_enrollments_on_membership_change();
