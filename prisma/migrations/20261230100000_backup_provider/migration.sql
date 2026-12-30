-- #141: a backup provider takes over a monthly service. Additive.
--
-- The backup is a normal award for the same service in the same community. An
-- admin then records the replacement: the homes move to the backup provider's
-- own agreement and plan on startDate, with the cards they already saved, and
-- the old plan ends that day. No agreement, plan, bill or charge changes its
-- provider, so each provider is paid for its own visits.

CREATE TABLE "ServiceReplacement" (
  "id" TEXT PRIMARY KEY,
  "fromAgreementId" TEXT NOT NULL UNIQUE REFERENCES "ServiceAgreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "toAgreementId" TEXT NOT NULL UNIQUE REFERENCES "ServiceAgreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  -- Local date of the backup provider's first visit to the moved homes.
  "startDate" TEXT NOT NULL,
  "createdByUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- The home's subscription with the old provider, whose saved card this one uses.
ALTER TABLE "RecurringSubscription" ADD COLUMN "movedFromId" TEXT UNIQUE REFERENCES "RecurringSubscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- One card setup still belongs to one consent, except for a moved home.
ALTER TABLE "RecurringSubscription" DROP CONSTRAINT IF EXISTS "RecurringSubscription_setupIntentId_key";
DROP INDEX IF EXISTS "RecurringSubscription_setupIntentId_key";
CREATE UNIQUE INDEX "RecurringSubscription_setupIntentId_key" ON "RecurringSubscription"("setupIntentId") WHERE "movedFromId" IS NULL;

-- True when no home can pay the provider more under the new card than under the old one.
CREATE FUNCTION bundleen_rate_card_not_higher(next_card JSONB, old_card JSONB) RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(
    (SELECT bool_and(COALESCE((next_card->'tierCents'->>key)::bigint <= value::bigint, false)) FROM jsonb_each_text(old_card->'tierCents')), false)
  AND NOT EXISTS (
    SELECT 1 FROM jsonb_each(COALESCE(next_card->'adjustmentCents', '{}')) q, jsonb_each_text(q.value) a
    WHERE a.value::bigint > COALESCE((old_card->'adjustmentCents'->q.key->>a.key)::bigint, 0))
  AND NOT EXISTS (
    SELECT 1 FROM jsonb_each(COALESCE(old_card->'adjustmentCents', '{}')) q, jsonb_each_text(q.value) a
    WHERE COALESCE((next_card->'adjustmentCents'->q.key->>a.key)::bigint, 0) > a.value::bigint)
$$;

CREATE FUNCTION service_replacement_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a "ServiceAgreement"; b "ServiceAgreement"; ca "ServiceAgreementRateCard"; cb "ServiceAgreementRateCard"; pa "RecurringPlan"; pb "RecurringPlan"; today date;
BEGIN
 IF TG_OP='UPDATE' AND NEW."createdByUserId" IS NULL AND (to_jsonb(NEW)-'createdByUserId')=(to_jsonb(OLD)-'createdByUserId') THEN RETURN NEW; END IF;
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'A provider replacement is final'; END IF;
 SELECT * INTO a FROM "ServiceAgreement" WHERE "id"=NEW."fromAgreementId" FOR UPDATE;
 SELECT * INTO b FROM "ServiceAgreement" WHERE "id"=NEW."toAgreementId" FOR UPDATE;
 SELECT * INTO ca FROM "ServiceAgreementRateCard" WHERE "agreementId"=a."id";
 SELECT * INTO cb FROM "ServiceAgreementRateCard" WHERE "agreementId"=b."id";
 SELECT * INTO pa FROM "RecurringPlan" WHERE "agreementId"=a."id" FOR UPDATE;
 SELECT * INTO pb FROM "RecurringPlan" WHERE "agreementId"=b."id" FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM "User" u JOIN "AdminAccessGrant" g ON g."userId"=u."id" WHERE u."id"=NEW."createdByUserId" AND u."role"='admin' AND g."status"='active') THEN RAISE EXCEPTION 'Only an active admin can replace a provider'; END IF;
 IF NOT COALESCE(a."communityId"=b."communityId" AND a."providerUserId"<>b."providerUserId" AND a."stripeMode"=b."stripeMode" AND b."status"='active'
  AND ca."templateHash"=cb."templateHash" AND pa."status" IN ('active','ending') AND pb."status"='active'
  AND pa."pricingSource"='rate_card' AND pb."pricingSource"='rate_card' AND NOT EXISTS(SELECT 1 FROM "ServiceReplacement" WHERE "fromAgreementId"=b."id"),false)
  THEN RAISE EXCEPTION 'A backup provider needs an active award for the same service in the same community'; END IF;
 IF NOT bundleen_rate_card_not_higher(cb."rateCard",ca."rateCard") THEN RAISE EXCEPTION 'A backup provider cannot cost any home more'; END IF;
 today:=(clock_timestamp() AT TIME ZONE pb."timezone")::date;
 IF NEW."startDate"<>to_char(NEW."startDate"::date,'YYYY-MM-DD') OR NEW."startDate"::date<today+7 OR NEW."startDate"<pb."anchorDate" OR (NEW."startDate"::date-pb."anchorDate"::date)%7<>0
  OR EXISTS(SELECT 1 FROM "RecurringPlanMonth" WHERE "planId"=pb."id" AND "month"=left(NEW."startDate",7)) THEN RAISE EXCEPTION 'The move needs 7 days of notice, a route day and a month that is not priced yet'; END IF;
 NEW."createdAt":=clock_timestamp() AT TIME ZONE 'UTC';
 RETURN NEW;
END $$;
CREATE TRIGGER "ServiceReplacement_guard" BEFORE INSERT OR UPDATE OR DELETE ON "ServiceReplacement" FOR EACH ROW EXECUTE FUNCTION service_replacement_guard();

-- The three functions below repeat their current definitions with the #141 lines added.
CREATE OR REPLACE FUNCTION public.recurring_plan_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE a "ServiceAgreement"; current_day date; handover text;
BEGIN
 SELECT * INTO a FROM "ServiceAgreement" WHERE "id"=NEW."agreementId" FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=NEW."timezone") THEN RAISE EXCEPTION 'Invalid recurring timezone'; END IF;
 current_day:=(clock_timestamp() AT TIME ZONE NEW."timezone")::date;
 IF TG_OP='INSERT' THEN
  IF NEW."status"<>'proposed' OR NEW."acceptedAt" IS NOT NULL OR NEW."endRequestedAt" IS NOT NULL OR NEW."endEffectiveDate" IS NOT NULL OR NEW."endedAt" IS NOT NULL OR NEW."anchorDate"::date<current_day OR NEW."anchorDate"<>to_char(NEW."anchorDate"::date,'YYYY-MM-DD') OR NEW."termsVersion"<>(CASE WHEN NEW."pricingSource"='rate_card' THEN 'recurring-rate-card-v1' ELSE 'recurring-monthly-cap-v1' END) THEN RAISE EXCEPTION 'Invalid recurring proposal'; END IF;
  IF NOT COALESCE(a."communityId"=NEW."communityId" AND a."providerUserId"=NEW."providerUserId" AND a."requestId"=NEW."requestId" AND a."scope"=NEW."scope" AND a."status"<>'cancelled',false) OR NOT EXISTS(SELECT 1 FROM "HoaServiceRequest" r JOIN "Community" c ON c."id"=r."communityId" JOIN "HoaProfile" h ON h."communityId"=c."id" WHERE r."id"=NEW."requestId" AND r."kind"='optional_group' AND c."type"='hoa' AND c."status"='active' AND h."timezone"=NEW."timezone" AND r."requiresAfterPhoto"=NEW."requiresAfterPhoto") THEN RAISE EXCEPTION 'Invalid recurring source agreement'; END IF;
  PERFORM 1 FROM "User" WHERE "id"=NEW."createdByUserId" FOR SHARE;
  PERFORM 1 FROM "CommunityStaffAssignment" WHERE "userId"=NEW."createdByUserId" AND "communityId"=NEW."communityId" FOR SHARE;
  PERFORM 1 FROM "AdminAccessGrant" WHERE "userId"=NEW."createdByUserId" FOR SHARE;
  IF (NEW."pricingSource"='rate_card') IS DISTINCT FROM (a."pricingBasis"='rate_card') THEN RAISE EXCEPTION 'Recurring price must follow the awarded agreement'; END IF;
  IF NEW."pricingSource"='rate_card' THEN
   IF NEW."billingMode"<>'monthly' OR NEW."cadenceDays"<>7 OR NEW."anchorDate"::date<current_day+14 OR a."status"<>'active' OR NOT EXISTS(SELECT 1 FROM "ServiceAgreementRateCard" WHERE "agreementId"=a."id") THEN RAISE EXCEPTION 'Rate-card service needs weekly route days and 14 days before the first visit'; END IF;
   IF NEW."createdByUserId"<>a."providerUserId" OR NOT EXISTS(SELECT 1 FROM "User" u JOIN "ProviderProfile" pp ON pp."userId"=u."id" WHERE u."id"=NEW."createdByUserId" AND u."isVerified" AND u."role"='provider' AND pp."accountStatus"='active') THEN RAISE EXCEPTION 'Only the awarded provider sets the first service date'; END IF;
  ELSIF NOT EXISTS(SELECT 1 FROM "User" u WHERE u."id"=NEW."createdByUserId" AND u."isVerified" AND (EXISTS(SELECT 1 FROM "CommunityStaffAssignment" s WHERE s."userId"=u."id" AND s."communityId"=NEW."communityId" AND s."role"='hoa_manager' AND s."status"='active') OR EXISTS(SELECT 1 FROM "AdminAccessGrant" g WHERE g."userId"=u."id" AND u."role"='admin' AND g."level"='owner' AND g."status"='active' AND NOT g."isStaffAccount" AND g."email"=lower(u."email")))) THEN RAISE EXCEPTION 'Recurring proposal requires scoped manager'; END IF;
  IF EXISTS(SELECT 1 FROM "ServiceOccurrence" WHERE "agreementId"=a."id" AND "recurringPlanId" IS NULL AND ("serviceDate" AT TIME ZONE 'UTC' AT TIME ZONE NEW."timezone")::date>=NEW."anchorDate"::date) THEN RAISE EXCEPTION 'Recurring coverage overlaps finite service'; END IF;
 ELSE
  -- The day a backup provider takes over (#141). Service with the old provider ends then, without the 30 days.
  SELECT "startDate" INTO handover FROM "ServiceReplacement" WHERE "fromAgreementId"=NEW."agreementId";
  IF ROW(NEW."id",NEW."agreementId",NEW."requestId",NEW."communityId",NEW."providerUserId",NEW."createdByUserId",NEW."scope",NEW."monthlyPriceCents",NEW."currency",NEW."billingMode",NEW."timezone",NEW."anchorDate",NEW."cadenceDays",NEW."requiresAfterPhoto",NEW."termsVersion",NEW."termsToken",NEW."createdAt",NEW."pricingSource") IS DISTINCT FROM ROW(OLD."id",OLD."agreementId",OLD."requestId",OLD."communityId",OLD."providerUserId",OLD."createdByUserId",OLD."scope",OLD."monthlyPriceCents",OLD."currency",OLD."billingMode",OLD."timezone",OLD."anchorDate",OLD."cadenceDays",OLD."requiresAfterPhoto",OLD."termsVersion",OLD."termsToken",OLD."createdAt",OLD."pricingSource") THEN RAISE EXCEPTION 'Recurring contract identity is immutable'; END IF;
  IF OLD."acceptedAt" IS NOT NULL AND NEW."acceptedAt" IS DISTINCT FROM OLD."acceptedAt" THEN RAISE EXCEPTION 'Provider acceptance is immutable'; END IF;
  IF OLD."endRequestedAt" IS NOT NULL AND ROW(NEW."endRequestedAt",NEW."endEffectiveDate") IS DISTINCT FROM ROW(OLD."endRequestedAt",OLD."endEffectiveDate")
   AND NOT COALESCE(NEW."endRequestedAt"=OLD."endRequestedAt" AND NEW."endEffectiveDate"=handover AND NEW."endEffectiveDate"<OLD."endEffectiveDate" AND OLD."status"='ending' AND NEW."status"='ending',false) THEN RAISE EXCEPTION 'Provider notice is immutable'; END IF;
  IF OLD."status"='proposed' AND NEW."status"='active' THEN
   PERFORM 1 FROM "User" WHERE "id"=NEW."providerUserId" FOR SHARE; PERFORM 1 FROM "ProviderProfile" WHERE "userId"=NEW."providerUserId" FOR SHARE;
   IF NOT EXISTS(SELECT 1 FROM "User" u JOIN "ProviderProfile" p ON p."userId"=u."id" WHERE u."id"=NEW."providerUserId" AND u."role"='provider' AND p."accountStatus"='active') THEN RAISE EXCEPTION 'Active awarded provider required'; END IF; NEW."acceptedAt":=clock_timestamp();
  ELSIF OLD."status"='active' AND NEW."status"='ending' THEN
   IF NEW."endEffectiveDate" IS NULL OR NEW."endEffectiveDate"<>to_char(NEW."endEffectiveDate"::date,'YYYY-MM-DD') OR (NEW."endEffectiveDate"::date<current_day+30 AND NEW."endEffectiveDate" IS DISTINCT FROM handover) THEN RAISE EXCEPTION 'Provider ending needs 30 local days notice'; END IF; NEW."endRequestedAt":=clock_timestamp();
  ELSIF OLD."status"='ending' AND NEW."status"='ended' THEN
   IF current_day<OLD."endEffectiveDate"::date THEN RAISE EXCEPTION 'Provider notice has not elapsed'; END IF; NEW."endedAt":=clock_timestamp();
  ELSIF OLD."status"='ending' AND NEW."status"='ending' AND NEW."endEffectiveDate" IS DISTINCT FROM OLD."endEffectiveDate" THEN
   NULL; -- Checked above: only to the earlier day a backup provider takes over.
  ELSIF NEW."status"<>OLD."status" OR ROW(NEW."acceptedAt",NEW."endRequestedAt",NEW."endEffectiveDate",NEW."endedAt") IS DISTINCT FROM ROW(OLD."acceptedAt",OLD."endRequestedAt",OLD."endEffectiveDate",OLD."endedAt") THEN RAISE EXCEPTION 'Invalid recurring lifecycle transition'; END IF;
 END IF; RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.recurring_subscription_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; e "ServiceTemplateEnrollment"; current_day date; expected_cap bigint; left_service boolean:=false; moved "RecurringSubscription";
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
 -- The resident pauses while away and resumes later (#131).
 IF NEW."residentPausedAt" IS DISTINCT FROM (CASE WHEN TG_OP='UPDATE' THEN OLD."residentPausedAt" END) THEN
  IF TG_OP='INSERT' OR OLD."status"<>'active' OR NEW."status"<>'active' OR p."pricingSource"<>'rate_card' OR (NEW."residentPausedAt" IS NOT NULL AND OLD."residentPausedAt" IS NOT NULL) THEN RAISE EXCEPTION 'Only an active home can pause or resume'; END IF;
  IF NEW."residentPausedAt" IS NOT NULL THEN NEW."residentPausedAt":=clock_timestamp() AT TIME ZONE 'UTC'; END IF;
 END IF;
 IF TG_OP='INSERT' AND EXISTS(SELECT 1 FROM "RecurringCharge" fc WHERE fc."planId"=NEW."planId" AND fc."payerUserId"=NEW."payerUserId" AND fc.status<>'canceled' AND fc."paidAt" IS NULL AND fc."firstFailedAt" IS NOT NULL) THEN RAISE EXCEPTION 'An unpaid bill must be paid before joining again'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW."status"<>'pending' OR NEW."customerId" IS NOT NULL OR NEW."paymentMethodId" IS NOT NULL OR NEW."setupIntentId" IS NOT NULL OR NEW."cardVerifiedAt" IS NOT NULL OR NEW."stopKind" IS NOT NULL OR NEW."stopEffectiveDate" IS NOT NULL OR NEW."stopRequestedAt" IS NOT NULL OR NEW."stoppedAt" IS NOT NULL THEN RAISE EXCEPTION 'New recurring consent requires unverified card'; END IF; NEW."acceptedAt":=clock_timestamp();
 ELSE
  -- A replacement card: only the one this resident paid a declined bill of this
  -- subscription with, and agreed to use for later bills.
  IF (to_jsonb(NEW)-ARRAY['paymentMethodId','setupIntentId','updatedAt'])=(to_jsonb(OLD)-ARRAY['paymentMethodId','setupIntentId','updatedAt']) AND NEW."setupIntentId" IS DISTINCT FROM OLD."setupIntentId"
   AND EXISTS(SELECT 1 FROM "RecurringChargeRecovery" r JOIN "RecurringCharge" rc ON rc.id=r."chargeId" WHERE rc."subscriptionId"=NEW."id" AND rc."customerId"=NEW."customerId" AND rc."paidAt" IS NOT NULL AND r."useForLater" AND r."payerUserId"=NEW."payerUserId" AND r."paymentMethodId"=NEW."paymentMethodId" AND r."setupIntentId"=NEW."setupIntentId") THEN RETURN NEW; END IF;
  IF ROW(NEW."id",NEW."planId",NEW."payerUserId",NEW."unitId",NEW."membershipId",NEW."startDate",NEW."monthlyCapCents",NEW."currency",NEW."termsVersion",NEW."termsToken",NEW."acceptedAt",NEW."receiptEmail",NEW."createdAt",NEW."enrollmentId",NEW."movedFromId") IS DISTINCT FROM ROW(OLD."id",OLD."planId",OLD."payerUserId",OLD."unitId",OLD."membershipId",OLD."startDate",OLD."monthlyCapCents",OLD."currency",OLD."termsVersion",OLD."termsToken",OLD."acceptedAt",OLD."receiptEmail",OLD."createdAt",OLD."enrollmentId",OLD."movedFromId") THEN RAISE EXCEPTION 'Recurring consent identity is immutable'; END IF;
  IF OLD."cardVerifiedAt" IS NOT NULL AND ROW(NEW."customerId",NEW."paymentMethodId",NEW."setupIntentId",NEW."cardVerifiedAt") IS DISTINCT FROM ROW(OLD."customerId",OLD."paymentMethodId",OLD."setupIntentId",OLD."cardVerifiedAt") THEN RAISE EXCEPTION 'Recurring card identity is immutable'; END IF;
  IF OLD."stopKind" IS NOT NULL AND ROW(NEW."stopKind",NEW."stopRequestedAt",NEW."stopEffectiveDate") IS DISTINCT FROM ROW(OLD."stopKind",OLD."stopRequestedAt",OLD."stopEffectiveDate") THEN RAISE EXCEPTION 'Recurring notice is immutable'; END IF;
  IF OLD."status"='pending' AND NEW."status"='active' THEN
   IF NEW."customerId" IS NULL OR coalesce(length(NEW."paymentMethodId"),0)=0 OR coalesce(length(NEW."setupIntentId"),0)=0 OR NOT EXISTS(SELECT 1 FROM "User" WHERE "id"=NEW."payerUserId" AND (CASE WHEN NEW."stripeMode"='live' THEN "stripeLiveCustomerId" ELSE "stripeTestCustomerId" END)=NEW."customerId") THEN RAISE EXCEPTION 'Recurring activation requires owned verified card'; END IF;
   -- A home moved to a backup provider keeps the card it already saved (#141): same payer, home and card, and never a higher maximum.
   IF NEW."movedFromId" IS NOT NULL THEN
    SELECT * INTO moved FROM "RecurringSubscription" WHERE "id"=NEW."movedFromId" FOR SHARE;
    IF NOT COALESCE(moved."status"='active' AND moved."paymentPausedAt" IS NULL AND moved."cardVerifiedAt" IS NOT NULL
     AND ROW(moved."payerUserId",moved."unitId",moved."membershipId",moved."customerId",moved."paymentMethodId",moved."setupIntentId",moved."stripeMode")=ROW(NEW."payerUserId",NEW."unitId",NEW."membershipId",NEW."customerId",NEW."paymentMethodId",NEW."setupIntentId",NEW."stripeMode")
     AND NEW."monthlyCapCents"<=moved."monthlyCapCents"
     AND EXISTS(SELECT 1 FROM "ServiceReplacement" r JOIN "RecurringPlan" op ON op."agreementId"=r."fromAgreementId" WHERE op."id"=moved."planId" AND r."toAgreementId"=p."agreementId" AND r."startDate"=NEW."startDate"),false) THEN RAISE EXCEPTION 'A moved home must match its current service and card'; END IF;
   END IF;NEW."cardVerifiedAt":=clock_timestamp();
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
 -- Counted late: residents did not get 7 days' notice, so the price cannot rise.
 NEW."pricedHomes":=CASE WHEN today>opens AND previous IS NOT NULL THEN greatest(homes,previous) ELSE homes END;
 -- The month a backup provider takes over is never priced for a smaller group than the old service was (#141).
 SELECT o."pricedHomes" INTO floor_homes FROM "ServiceReplacement" r JOIN "RecurringPlan" op ON op."agreementId"=r."fromAgreementId" JOIN "RecurringPlanMonth" o ON o."planId"=op."id"
  WHERE r."toAgreementId"=p."agreementId" AND left(r."startDate",7)=NEW."month" AND o."month"<=NEW."month" ORDER BY o."month" DESC LIMIT 1;
 NEW."pricedHomes":=greatest(NEW."pricedHomes",floor_homes);
 RETURN NEW;
END $function$;
