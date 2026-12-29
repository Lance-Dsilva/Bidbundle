-- Monthly billing for standard services priced by a rate card (#122 part 3).
-- Additive: two columns, one table, and new branches in three existing guards.
-- Fixed-price recurring plans keep their terms, notice and price. No row changes.
-- Nothing here charges anyone; charging stays behind the recurring switches.

ALTER TABLE "RecurringPlan" ADD COLUMN "pricingSource" TEXT NOT NULL DEFAULT 'fixed' CHECK ("pricingSource" IN ('fixed','rate_card'));
ALTER TABLE "RecurringSubscription" ADD COLUMN "enrollmentId" TEXT;
CREATE INDEX "RecurringSubscription_enrollmentId_idx" ON "RecurringSubscription"("enrollmentId");

-- The group size that prices one month. Counted once, never edited.
CREATE TABLE "RecurringPlanMonth" (
  "planId" TEXT NOT NULL REFERENCES "RecurringPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "month" TEXT NOT NULL CHECK ("month" ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  "countedHomes" INTEGER NOT NULL CHECK ("countedHomes" >= 1),
  "pricedHomes" INTEGER NOT NULL CHECK ("pricedHomes" >= "countedHomes"),
  "countedOn" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("planId","month")
);

-- Provider price for one home, before Bundleen's fee. Mirrors providerPriceCents:
-- base answers and the chosen frequency have no entry in adjustmentCents. 1 or 2
-- homes pay the smallest group's price.
CREATE FUNCTION recurring_rate_card_cents(card JSONB, answers JSONB, homes INTEGER) RETURNS INTEGER LANGUAGE sql IMMUTABLE AS $$
 SELECT (card->'tierCents'->>(CASE WHEN homes>=20 THEN '20_plus' WHEN homes>=10 THEN '10_19' WHEN homes>=6 THEN '6_9' ELSE '3_5' END))::integer
  + coalesce((SELECT sum((card->'adjustmentCents'->a.key->>(a.value))::integer) FROM jsonb_each_text(answers) a),0)::integer
$$;
-- The most a home can owe the provider in one month: the smallest group's price
-- for every visit the chosen frequency can put in a 31-day month.
CREATE FUNCTION recurring_rate_card_cap_cents(agreement TEXT, answers JSONB) RETURNS BIGINT LANGUAGE sql STABLE AS $$
 SELECT recurring_rate_card_cents("rateCard",answers,1)::bigint * (CASE
   WHEN "templateSnapshot"->>'priceUnit'='per_home_per_month' THEN 1
   ELSE CASE answers->>'frequency' WHEN 'weekly' THEN 5 WHEN 'every_2_weeks' THEN 3 WHEN 'monthly' THEN 1 WHEN 'every_2_months' THEN 1 WHEN 'quarterly' THEN 1 END END)
 FROM "ServiceAgreementRateCard" WHERE "agreementId"=agreement
$$;

CREATE FUNCTION recurring_plan_month_guard() RETURNS trigger LANGUAGE plpgsql AS $$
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
 SELECT count(*) INTO homes FROM "RecurringSubscription" WHERE "planId"=p."id" AND "status"='active';
 SELECT "pricedHomes" INTO previous FROM "RecurringPlanMonth" WHERE "planId"=p."id" AND "month"=to_char((NEW."month"||'-01')::date-interval '1 month','YYYY-MM');
 NEW."countedHomes":=homes;NEW."countedOn":=to_char(today,'YYYY-MM-DD');NEW."createdAt":=clock_timestamp();
 -- Counted late: residents did not get 7 days' notice, so the price cannot rise.
 NEW."pricedHomes":=CASE WHEN today>opens AND previous IS NOT NULL THEN greatest(homes,previous) ELSE homes END;
 RETURN NEW;
END $$;
CREATE TRIGGER "RecurringPlanMonth_guard" BEFORE INSERT OR UPDATE OR DELETE ON "RecurringPlanMonth" FOR EACH ROW EXECUTE FUNCTION recurring_plan_month_guard();
CREATE TRIGGER "RecurringPlanMonth_no_truncate" BEFORE TRUNCATE ON "RecurringPlanMonth" FOR EACH STATEMENT EXECUTE FUNCTION recurring_plan_month_guard();

-- Leaving a service stops it at once (owner decision): billing ends and every
-- visit from today on is cancelled, except one the provider has already started.
-- Earlier visits stay for the provider to resolve and are billed if completed.
CREATE FUNCTION recurring_enrollment_left() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE s record; today date; started boolean;
BEGIN
 IF OLD."status"<>'active' OR (TG_OP='UPDATE' AND NEW."status"='active') THEN RETURN NULL; END IF;
 FOR s IN SELECT r."id",r."status",p."timezone" FROM "RecurringSubscription" r JOIN "RecurringPlan" p ON p."id"=r."planId" WHERE r."enrollmentId"=OLD."id" AND r."status" IN ('pending','active') ORDER BY r."id" LOOP
  IF s."status"='pending' THEN UPDATE "RecurringSubscription" SET "status"='cancelled',"stoppedAt"=clock_timestamp(),"updatedAt"=clock_timestamp() WHERE "id"=s."id"; CONTINUE; END IF;
  today:=(clock_timestamp() AT TIME ZONE s."timezone")::date;
  SELECT EXISTS(SELECT 1 FROM "ServiceVisit" v JOIN "ServiceOccurrence" o ON o."id"=v."occurrenceId" WHERE v."recurringSubscriptionId"=s."id" AND v."status"='in_progress' AND o."recurringLocalDate"=to_char(today,'YYYY-MM-DD')) INTO started;
  UPDATE "RecurringSubscription" SET "status"='cancelled',"stopKind"='cancel',"stopRequestedAt"=clock_timestamp(),"stopEffectiveDate"=to_char(today+CASE WHEN started THEN 1 ELSE 0 END,'YYYY-MM-DD'),"stoppedAt"=clock_timestamp(),"updatedAt"=clock_timestamp() WHERE "id"=s."id";
  UPDATE "ServiceVisit" v SET "status"='cancelled',"statusChangedAt"=clock_timestamp(),"updatedAt"=clock_timestamp() FROM "ServiceOccurrence" o WHERE o."id"=v."occurrenceId" AND v."recurringSubscriptionId"=s."id" AND o."recurringLocalDate">=to_char(today,'YYYY-MM-DD') AND v."status" IN ('unscheduled','scheduled','en_route');
 END LOOP;
 RETURN NULL;
END $$;
CREATE TRIGGER "zz_ServiceTemplateEnrollment_left" AFTER UPDATE OR DELETE ON "ServiceTemplateEnrollment" FOR EACH ROW EXECUTE FUNCTION recurring_enrollment_left();

-- The guards below keep their current bodies; "rate_card" branches are new.
CREATE OR REPLACE FUNCTION public.recurring_plan_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE a "ServiceAgreement"; current_day date;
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
  IF ROW(NEW."id",NEW."agreementId",NEW."requestId",NEW."communityId",NEW."providerUserId",NEW."createdByUserId",NEW."scope",NEW."monthlyPriceCents",NEW."currency",NEW."billingMode",NEW."timezone",NEW."anchorDate",NEW."cadenceDays",NEW."requiresAfterPhoto",NEW."termsVersion",NEW."termsToken",NEW."createdAt",NEW."pricingSource") IS DISTINCT FROM ROW(OLD."id",OLD."agreementId",OLD."requestId",OLD."communityId",OLD."providerUserId",OLD."createdByUserId",OLD."scope",OLD."monthlyPriceCents",OLD."currency",OLD."billingMode",OLD."timezone",OLD."anchorDate",OLD."cadenceDays",OLD."requiresAfterPhoto",OLD."termsVersion",OLD."termsToken",OLD."createdAt",OLD."pricingSource") THEN RAISE EXCEPTION 'Recurring contract identity is immutable'; END IF;
  IF OLD."acceptedAt" IS NOT NULL AND NEW."acceptedAt" IS DISTINCT FROM OLD."acceptedAt" THEN RAISE EXCEPTION 'Provider acceptance is immutable'; END IF;
  IF OLD."endRequestedAt" IS NOT NULL AND ROW(NEW."endRequestedAt",NEW."endEffectiveDate") IS DISTINCT FROM ROW(OLD."endRequestedAt",OLD."endEffectiveDate") THEN RAISE EXCEPTION 'Provider notice is immutable'; END IF;
  IF OLD."status"='proposed' AND NEW."status"='active' THEN
   PERFORM 1 FROM "User" WHERE "id"=NEW."providerUserId" FOR SHARE; PERFORM 1 FROM "ProviderProfile" WHERE "userId"=NEW."providerUserId" FOR SHARE;
   IF NOT EXISTS(SELECT 1 FROM "User" u JOIN "ProviderProfile" p ON p."userId"=u."id" WHERE u."id"=NEW."providerUserId" AND u."role"='provider' AND p."accountStatus"='active') THEN RAISE EXCEPTION 'Active awarded provider required'; END IF; NEW."acceptedAt":=clock_timestamp();
  ELSIF OLD."status"='active' AND NEW."status"='ending' THEN
   IF NEW."endEffectiveDate" IS NULL OR NEW."endEffectiveDate"<>to_char(NEW."endEffectiveDate"::date,'YYYY-MM-DD') OR NEW."endEffectiveDate"::date<current_day+30 THEN RAISE EXCEPTION 'Provider ending needs 30 local days notice'; END IF; NEW."endRequestedAt":=clock_timestamp();
  ELSIF OLD."status"='ending' AND NEW."status"='ended' THEN
   IF current_day<OLD."endEffectiveDate"::date THEN RAISE EXCEPTION 'Provider notice has not elapsed'; END IF; NEW."endedAt":=clock_timestamp();
  ELSIF NEW."status"<>OLD."status" OR ROW(NEW."acceptedAt",NEW."endRequestedAt",NEW."endEffectiveDate",NEW."endedAt") IS DISTINCT FROM ROW(OLD."acceptedAt",OLD."endRequestedAt",OLD."endEffectiveDate",OLD."endedAt") THEN RAISE EXCEPTION 'Invalid recurring lifecycle transition'; END IF;
 END IF; RETURN NEW;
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
 IF TG_OP='INSERT' THEN
  IF NEW."status"<>'pending' OR NEW."customerId" IS NOT NULL OR NEW."paymentMethodId" IS NOT NULL OR NEW."setupIntentId" IS NOT NULL OR NEW."cardVerifiedAt" IS NOT NULL OR NEW."stopKind" IS NOT NULL OR NEW."stopEffectiveDate" IS NOT NULL OR NEW."stopRequestedAt" IS NOT NULL OR NEW."stoppedAt" IS NOT NULL THEN RAISE EXCEPTION 'New recurring consent requires unverified card'; END IF; NEW."acceptedAt":=clock_timestamp();
 ELSE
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
  IF OLD."status" IN ('completed','skipped','blocked','cancelled') AND NEW."status"<>OLD."status" THEN RAISE EXCEPTION 'Resolved recurring service cannot be reopened';END IF;
  IF NEW."status"='completed' AND OLD."status"<>'completed' AND (o."recurringLocalDate"::date>(clock_timestamp() AT TIME ZONE p."timezone")::date OR (s."stopEffectiveDate" IS NOT NULL AND o."recurringLocalDate">=s."stopEffectiveDate") OR (p."endEffectiveDate" IS NOT NULL AND o."recurringLocalDate">=p."endEffectiveDate")) THEN RAISE EXCEPTION 'Recurring service is future or outside notice coverage';END IF;
  IF EXISTS(SELECT 1 FROM "RecurringBillLine" WHERE "visitId"=NEW."id") AND ROW(NEW."status",NEW."completedAt",NEW."allocatedVisitCents",NEW."billingPayerUserId") IS DISTINCT FROM ROW(OLD."status",OLD."completedAt",OLD."allocatedVisitCents",OLD."billingPayerUserId") THEN RAISE EXCEPTION 'Sealed monthly service is immutable';END IF;RETURN NEW;
 END IF;
 IF o."status" IN ('completed','cancelled') OR NEW."status"<>'unscheduled' OR NEW."completedAt" IS NOT NULL THEN RAISE EXCEPTION 'New recurring service must start unscheduled';END IF;
 IF NOT COALESCE(p."status" IN ('active','ending') AND p."acceptedAt" IS NOT NULL AND o."recurringLocalDate">=p."anchorDate" AND (p."endEffectiveDate" IS NULL OR o."recurringLocalDate"<p."endEffectiveDate") AND s."planId"=p."id" AND s."status"='active' AND s."cardVerifiedAt" IS NOT NULL AND s."startDate"<=o."recurringLocalDate" AND (s."stopEffectiveDate" IS NULL OR o."recurringLocalDate"<s."stopEffectiveDate") AND NEW."unitId"=s."unitId" AND NEW."billingPayerUserId"=s."payerUserId" AND NEW."recurringMonth"=substring(o."recurringLocalDate",1,7) AND NEW."requiresAfterPhoto"=p."requiresAfterPhoto" AND NEW."redoOfVisitId" IS NULL,false) THEN RAISE EXCEPTION 'Invalid recurring visit authorization';END IF;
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
