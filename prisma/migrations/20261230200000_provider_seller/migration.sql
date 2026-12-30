-- The provider is the seller (#146). Each sign-up records who sells the service
-- and which contract and terms the resident accepted. Older rows keep nulls.
ALTER TABLE "ServiceTemplateEnrollment"
  ADD COLUMN "sellerName" TEXT,
  ADD COLUMN "termsVersion" TEXT,
  ADD COLUMN "termsAcceptedAt" TIMESTAMP(3),
  ADD CONSTRAINT "ServiceTemplateEnrollment_acceptance_whole" CHECK (
    ("sellerName" IS NULL AND "termsVersion" IS NULL AND "termsAcceptedAt" IS NULL)
    OR ("sellerName" IS NOT NULL AND btrim("sellerName") <> '' AND "termsVersion" IS NOT NULL AND "termsAcceptedAt" IS NOT NULL));

-- Cancelling a sign-up cannot change what was accepted.
CREATE OR REPLACE FUNCTION public.bundleen_service_template_enrollment_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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
       AND ROW(NEW."id", NEW."agreementId", NEW."requestId", NEW."communityId", NEW."unitId", NEW."membershipId", NEW."payerUserId", NEW."answers", NEW."templateHash", NEW."joinedAt", NEW."feeBps", NEW."feeMinCents", NEW."sellerName", NEW."termsVersion", NEW."termsAcceptedAt")
         IS NOT DISTINCT FROM
           ROW(OLD."id", OLD."agreementId", OLD."requestId", OLD."communityId", OLD."unitId", OLD."membershipId", OLD."payerUserId", OLD."answers", OLD."templateHash", OLD."joinedAt", OLD."feeBps", OLD."feeMinCents", OLD."sellerName", OLD."termsVersion", OLD."termsAcceptedAt") THEN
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
END $function$;

-- Pilot prices never rise, and a lower one needs 7 days' notice.
-- A month counted late can now have more homes than it is priced for.
ALTER TABLE "RecurringPlanMonth" DROP CONSTRAINT "RecurringPlanMonth_check", ADD CONSTRAINT "RecurringPlanMonth_priced_positive" CHECK ("pricedHomes" > 0);

CREATE OR REPLACE FUNCTION public.recurring_plan_month_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; today date; opens date; homes integer; previous integer; floor_homes integer;
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'A counted month is final'; END IF;
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId";
 PERFORM 1 FROM "ServiceAgreement" WHERE "id"=p."agreementId" FOR UPDATE;
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId" FOR UPDATE;
 today:=(clock_timestamp() AT TIME ZONE p."timezone")::date;
 -- The first month opens 7 days before the first visit, later months 7 days before the 1st.
 opens:=greatest((NEW."month"||'-01')::date,p."anchorDate"::date)-7;
 IF p."pricingSource"<>'rate_card' OR p."status" NOT IN ('active','ending') OR today<opens OR (NEW."month"||'-01')::date+interval '1 month'<=today OR ((NEW."month"||'-01')::date+interval '1 month')::date<=p."anchorDate"::date THEN RAISE EXCEPTION 'This month cannot be counted now'; END IF;
 SELECT count(*) INTO homes FROM "RecurringSubscription" WHERE "planId"=p."id" AND "status"='active' AND "paymentPausedAt" IS NULL AND "residentPausedAt" IS NULL;
 SELECT "pricedHomes" INTO previous FROM "RecurringPlanMonth" WHERE "planId"=p."id" AND "month"=to_char((NEW."month"||'-01')::date-interval '1 month','YYYY-MM');
 NEW."countedHomes":=homes;NEW."countedOn":=to_char(today,'YYYY-MM-DD');NEW."createdAt":=clock_timestamp();
 -- A group's price never rises when homes leave. A lower price needs 7 days' notice, so a late count keeps last month's price.
 NEW."pricedHomes":=CASE WHEN previous IS NULL THEN homes WHEN today>opens THEN previous ELSE greatest(homes,previous) END;
 -- The month a backup provider takes over is never priced for a smaller group than the old service was (#141).
 SELECT o."pricedHomes" INTO floor_homes FROM "ServiceReplacement" r JOIN "RecurringPlan" op ON op."agreementId"=r."fromAgreementId" JOIN "RecurringPlanMonth" o ON o."planId"=op."id"
  WHERE r."toAgreementId"=p."agreementId" AND left(r."startDate",7)=NEW."month" AND o."month"<=NEW."month" ORDER BY o."month" DESC LIMIT 1;
 NEW."pricedHomes":=greatest(NEW."pricedHomes",floor_homes);
 RETURN NEW;
END $function$;
