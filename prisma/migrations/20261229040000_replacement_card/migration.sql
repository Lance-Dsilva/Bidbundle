-- A card that paid a declined monthly bill can pay the later bills too, when the
-- resident agrees. Additive: one column and one new branch in the guard.
ALTER TABLE "RecurringChargeRecovery" ADD COLUMN "useForLater" BOOLEAN NOT NULL DEFAULT false;

-- The current guard body; only the replacement card branch is new.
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
