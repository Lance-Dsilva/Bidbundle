-- A resident pauses a monthly service and resumes it later (#131). Additive:
-- one nullable column, and the pause rules in three existing guards.
ALTER TABLE "RecurringSubscription" ADD COLUMN "residentPausedAt" TIMESTAMP(3);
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
  IF NEW."paymentHeld" AND NOT OLD."paymentHeld" AND (NEW."status"<>'cancelled' OR OLD."status" NOT IN ('unscheduled','scheduled','en_route') OR NOT COALESCE(s."paymentPausedAt" IS NOT NULL OR
   -- A resident's own pause keeps the notice of a skip: a visit too close to skip still happens.
   (s."residentPausedAt" IS NOT NULL AND OLD."status" IN ('unscheduled','scheduled') AND COALESCE(o."movedToDate",o."recurringLocalDate")::date>(clock_timestamp() AT TIME ZONE p."timezone")::date+CASE WHEN o."movedToDate" IS NULL THEN 1 ELSE 0 END),false)) THEN RAISE EXCEPTION 'Only a pause holds a visit'; END IF;
  -- A held visit comes back when the resident pays or resumes. Nothing else reopens.
  IF OLD."paymentHeld" AND NOT NEW."paymentHeld" THEN
   IF NOT COALESCE(OLD."status"='cancelled' AND NEW."status"='unscheduled' AND s."status"='active' AND s."paymentPausedAt" IS NULL AND s."residentPausedAt" IS NULL AND o."status" NOT IN ('completed','cancelled') AND COALESCE(o."movedToDate",o."recurringLocalDate")::date>(clock_timestamp() AT TIME ZONE p."timezone")::date AND (s."stopEffectiveDate" IS NULL OR o."recurringLocalDate"<s."stopEffectiveDate") AND (p."endEffectiveDate" IS NULL OR o."recurringLocalDate"<p."endEffectiveDate") AND NOT EXISTS(SELECT 1 FROM "RecurringBillLine" WHERE "visitId"=NEW."id"),false) THEN RAISE EXCEPTION 'A held visit returns only after payment'; END IF;
   RETURN NEW;
  END IF;
  -- Missed: the service day ended and the visit was still open. It stays on record.
  IF NEW."missedAt" IS DISTINCT FROM OLD."missedAt" THEN
   IF NOT COALESCE(OLD."missedAt" IS NULL AND OLD."status" IN ('unscheduled','scheduled','en_route','in_progress') AND NEW."status"=OLD."status" AND COALESCE(o."movedToDate",o."recurringLocalDate")::date<(clock_timestamp() AT TIME ZONE p."timezone")::date,false) THEN RAISE EXCEPTION 'Only an open visit on a past day is missed'; END IF;
   NEW."missedAt":=clock_timestamp() AT TIME ZONE 'UTC';
  END IF;
  IF NEW."skippedByResidentAt" IS DISTINCT FROM OLD."skippedByResidentAt" THEN
   -- A full day's notice: the skip comes before the day ahead of the visit begins.
   -- After a move, the resident can still say no until the visit day begins.
   IF NOT COALESCE(OLD."skippedByResidentAt" IS NULL AND NEW."status"='skipped' AND OLD."status" IN ('unscheduled','scheduled') AND COALESCE(o."movedToDate",o."recurringLocalDate")::date>(clock_timestamp() AT TIME ZONE p."timezone")::date+CASE WHEN o."movedToDate" IS NULL THEN 1 ELSE 0 END,false) THEN RAISE EXCEPTION 'A resident skip needs 24 hours notice'; END IF;
   NEW."skippedByResidentAt":=clock_timestamp() AT TIME ZONE 'UTC';
  END IF;
  IF OLD."status" IN ('completed','skipped','blocked','cancelled') AND NEW."status"<>OLD."status" THEN RAISE EXCEPTION 'Resolved recurring service cannot be reopened';END IF;
  IF NEW."status"='completed' AND OLD."status"<>'completed' AND (COALESCE(o."movedToDate",o."recurringLocalDate")::date>(clock_timestamp() AT TIME ZONE p."timezone")::date OR (s."stopEffectiveDate" IS NOT NULL AND o."recurringLocalDate">=s."stopEffectiveDate") OR (p."endEffectiveDate" IS NOT NULL AND o."recurringLocalDate">=p."endEffectiveDate")) THEN RAISE EXCEPTION 'Recurring service is future or outside notice coverage';END IF;
  IF EXISTS(SELECT 1 FROM "RecurringBillLine" WHERE "visitId"=NEW."id") AND ROW(NEW."status",NEW."completedAt",NEW."allocatedVisitCents",NEW."billingPayerUserId") IS DISTINCT FROM ROW(OLD."status",OLD."completedAt",OLD."allocatedVisitCents",OLD."billingPayerUserId") THEN RAISE EXCEPTION 'Sealed monthly service is immutable';END IF;RETURN NEW;
 END IF;
 IF o."status" IN ('completed','cancelled') OR NEW."status"<>'unscheduled' OR NEW."completedAt" IS NOT NULL THEN RAISE EXCEPTION 'New recurring service must start unscheduled';END IF;
 IF NOT COALESCE(p."status" IN ('active','ending') AND p."acceptedAt" IS NOT NULL AND o."recurringLocalDate">=p."anchorDate" AND (p."endEffectiveDate" IS NULL OR o."recurringLocalDate"<p."endEffectiveDate") AND s."planId"=p."id" AND s."status"='active' AND s."paymentPausedAt" IS NULL AND s."residentPausedAt" IS NULL AND NOT NEW."paymentHeld" AND s."cardVerifiedAt" IS NOT NULL AND s."startDate"<=o."recurringLocalDate" AND (s."stopEffectiveDate" IS NULL OR o."recurringLocalDate"<s."stopEffectiveDate") AND NEW."unitId"=s."unitId" AND NEW."billingPayerUserId"=s."payerUserId" AND NEW."recurringMonth"=substring(o."recurringLocalDate",1,7) AND NEW."requiresAfterPhoto"=p."requiresAfterPhoto" AND NEW."redoOfVisitId" IS NULL,false) THEN RAISE EXCEPTION 'Invalid recurring visit authorization';END IF;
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

-- A paused home does not count toward the group price.
CREATE OR REPLACE FUNCTION public.recurring_plan_month_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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
 SELECT count(*) INTO homes FROM "RecurringSubscription" WHERE "planId"=p."id" AND "status"='active' AND "paymentPausedAt" IS NULL AND "residentPausedAt" IS NULL;
 SELECT "pricedHomes" INTO previous FROM "RecurringPlanMonth" WHERE "planId"=p."id" AND "month"=to_char((NEW."month"||'-01')::date-interval '1 month','YYYY-MM');
 NEW."countedHomes":=homes;NEW."countedOn":=to_char(today,'YYYY-MM-DD');NEW."createdAt":=clock_timestamp();
 -- Counted late: residents did not get 7 days' notice, so the price cannot rise.
 NEW."pricedHomes":=CASE WHEN today>opens AND previous IS NOT NULL THEN greatest(homes,previous) ELSE homes END;
 RETURN NEW;
END $function$;
