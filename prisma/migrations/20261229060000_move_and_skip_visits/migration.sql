-- Moving a service day and skipping a visit (#138). Additive: two nullable
-- columns and new branches in three guards. The original route day and the
-- billing month never change, so prices and bills are not affected by a move.
ALTER TABLE "ServiceOccurrence" ADD COLUMN "movedToDate" TEXT;
ALTER TABLE "ServiceVisit" ADD COLUMN "skippedByResidentAt" TIMESTAMP(3);
CREATE OR REPLACE FUNCTION public.recurring_occurrence_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan";
BEGIN
 IF TG_OP='UPDATE' THEN
  IF OLD."recurringPlanId" IS NOT NULL THEN
   PERFORM 1 FROM "ServiceAgreement" WHERE "id"=OLD."agreementId" FOR UPDATE;
   SELECT * INTO p FROM "RecurringPlan" WHERE "id"=OLD."recurringPlanId";
   IF NEW."status" IN ('completed','cancelled') AND OLD."status"<>NEW."status" AND EXISTS(SELECT 1 FROM "ServiceVisit" WHERE "occurrenceId"=OLD."id" AND "status" NOT IN ('completed','skipped','blocked','cancelled')) THEN RAISE EXCEPTION 'Resolve all recurring visits before closing';END IF;
   IF OLD."status" IN ('completed','cancelled') AND NEW."status"<>OLD."status" THEN RAISE EXCEPTION 'Closed recurring days remain closed';END IF;
   IF NEW."status" IN ('completed','cancelled') AND OLD."status"<>NEW."status" AND COALESCE(NEW."movedToDate",OLD."recurringLocalDate")::date>(clock_timestamp() AT TIME ZONE p."timezone")::date THEN RAISE EXCEPTION 'Future recurring days cannot close';END IF;
  END IF;
  -- A provider may move an open day a few days, inside its billing month. The original route day stays on record.
  IF NEW."movedToDate" IS DISTINCT FROM OLD."movedToDate" THEN
   IF NOT COALESCE(OLD."recurringPlanId" IS NOT NULL AND OLD."status"='planned' AND NEW."status"='planned' AND NEW."movedToDate"=to_char(NEW."movedToDate"::date,'YYYY-MM-DD')
    AND NEW."movedToDate"::date>(clock_timestamp() AT TIME ZONE p."timezone")::date AND substring(NEW."movedToDate",1,7)=substring(OLD."recurringLocalDate",1,7)
    AND abs(NEW."movedToDate"::date-OLD."recurringLocalDate"::date)<p."cadenceDays" AND (p."endEffectiveDate" IS NULL OR NEW."movedToDate"<p."endEffectiveDate")
    AND NEW."serviceDate"=((NEW."movedToDate"::date+time '12:00') AT TIME ZONE p."timezone" AT TIME ZONE 'UTC')
    AND NOT EXISTS(SELECT 1 FROM "ServiceOccurrence" x WHERE x."recurringPlanId"=OLD."recurringPlanId" AND x."id"<>OLD."id" AND x."status"<>'cancelled' AND COALESCE(x."movedToDate",x."recurringLocalDate")=NEW."movedToDate")
    AND NOT EXISTS(SELECT 1 FROM "ServiceVisit" v WHERE v."occurrenceId"=OLD."id" AND v."status" IN ('en_route','in_progress','completed')),false) THEN RAISE EXCEPTION 'This service day cannot move to that date'; END IF;
  ELSIF OLD."recurringPlanId" IS NOT NULL AND NEW."serviceDate" IS DISTINCT FROM OLD."serviceDate" THEN RAISE EXCEPTION 'Recurring occurrence identity is immutable';
  END IF;
  IF ROW(NEW."recurringPlanId",NEW."recurringLocalDate") IS DISTINCT FROM ROW(OLD."recurringPlanId",OLD."recurringLocalDate") OR (OLD."recurringPlanId" IS NOT NULL AND ROW(NEW."agreementId",NEW."sequence") IS DISTINCT FROM ROW(OLD."agreementId",OLD."sequence")) THEN RAISE EXCEPTION 'Recurring occurrence identity is immutable'; END IF;RETURN NEW;
 END IF;
 IF NEW."movedToDate" IS NOT NULL THEN RAISE EXCEPTION 'A new service day has not moved'; END IF;
 IF NEW."recurringPlanId" IS NULL THEN IF NEW."recurringLocalDate" IS NOT NULL THEN RAISE EXCEPTION 'Recurring date requires plan'; END IF;RETURN NEW;END IF;
 IF NEW."status"<>'planned' OR NEW."closedAt" IS NOT NULL THEN RAISE EXCEPTION 'New recurring day must start planned';END IF;
 PERFORM 1 FROM "ServiceAgreement" WHERE "id"=NEW."agreementId" FOR UPDATE;
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."recurringPlanId" FOR UPDATE;
 IF NOT COALESCE(NEW."recurringLocalDate"=to_char(NEW."recurringLocalDate"::date,'YYYY-MM-DD') AND p."agreementId"=NEW."agreementId" AND p."acceptedAt" IS NOT NULL AND p."status" IN ('active','ending') AND NEW."recurringLocalDate">=p."anchorDate" AND (p."endEffectiveDate" IS NULL OR NEW."recurringLocalDate"<p."endEffectiveDate") AND ((NEW."recurringLocalDate"::date-p."anchorDate"::date)%p."cadenceDays")=0 AND NEW."serviceDate"=((NEW."recurringLocalDate"::date+time '12:00') AT TIME ZONE p."timezone" AT TIME ZONE 'UTC'),false) THEN RAISE EXCEPTION 'Invalid recurring service date'; END IF;RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.recurring_enrollment_left()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE s record; today date; started boolean;
BEGIN
 IF OLD."status"<>'active' OR (TG_OP='UPDATE' AND NEW."status"='active') THEN RETURN NULL; END IF;
 FOR s IN SELECT r."id",r."status",p."timezone" FROM "RecurringSubscription" r JOIN "RecurringPlan" p ON p."id"=r."planId" WHERE r."enrollmentId"=OLD."id" AND r."status" IN ('pending','active') ORDER BY r."id" LOOP
  IF s."status"='pending' THEN UPDATE "RecurringSubscription" SET "status"='cancelled',"stoppedAt"=clock_timestamp(),"updatedAt"=clock_timestamp() WHERE "id"=s."id"; CONTINUE; END IF;
  today:=(clock_timestamp() AT TIME ZONE s."timezone")::date;
  SELECT EXISTS(SELECT 1 FROM "ServiceVisit" v JOIN "ServiceOccurrence" o ON o."id"=v."occurrenceId" WHERE v."recurringSubscriptionId"=s."id" AND v."status"='in_progress' AND COALESCE(o."movedToDate",o."recurringLocalDate")=to_char(today,'YYYY-MM-DD')) INTO started;
  UPDATE "RecurringSubscription" SET "status"='cancelled',"stopKind"='cancel',"stopRequestedAt"=clock_timestamp(),"stopEffectiveDate"=to_char(today+CASE WHEN started THEN 1 ELSE 0 END,'YYYY-MM-DD'),"stoppedAt"=clock_timestamp(),"updatedAt"=clock_timestamp() WHERE "id"=s."id";
  UPDATE "ServiceVisit" v SET "status"='cancelled',"statusChangedAt"=clock_timestamp(),"updatedAt"=clock_timestamp() FROM "ServiceOccurrence" o WHERE o."id"=v."occurrenceId" AND v."recurringSubscriptionId"=s."id" AND COALESCE(o."movedToDate",o."recurringLocalDate")>=to_char(today,'YYYY-MM-DD') AND v."status" IN ('unscheduled','scheduled','en_route');
 END LOOP;
 RETURN NULL;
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
  IF NEW."paymentHeld" AND NOT OLD."paymentHeld" AND (NEW."status"<>'cancelled' OR OLD."status" NOT IN ('unscheduled','scheduled','en_route') OR s."paymentPausedAt" IS NULL) THEN RAISE EXCEPTION 'Only a payment pause holds a visit'; END IF;
  -- A visit held by a payment pause comes back after the resident pays. Nothing else reopens.
  IF OLD."paymentHeld" AND NOT NEW."paymentHeld" THEN
   IF NOT COALESCE(OLD."status"='cancelled' AND NEW."status"='unscheduled' AND s."status"='active' AND s."paymentPausedAt" IS NULL AND o."status" NOT IN ('completed','cancelled') AND COALESCE(o."movedToDate",o."recurringLocalDate")::date>(clock_timestamp() AT TIME ZONE p."timezone")::date AND (s."stopEffectiveDate" IS NULL OR o."recurringLocalDate"<s."stopEffectiveDate") AND (p."endEffectiveDate" IS NULL OR o."recurringLocalDate"<p."endEffectiveDate") AND NOT EXISTS(SELECT 1 FROM "RecurringBillLine" WHERE "visitId"=NEW."id"),false) THEN RAISE EXCEPTION 'A held visit returns only after payment'; END IF;
   RETURN NEW;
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
 IF NOT COALESCE(p."status" IN ('active','ending') AND p."acceptedAt" IS NOT NULL AND o."recurringLocalDate">=p."anchorDate" AND (p."endEffectiveDate" IS NULL OR o."recurringLocalDate"<p."endEffectiveDate") AND s."planId"=p."id" AND s."status"='active' AND s."paymentPausedAt" IS NULL AND NOT NEW."paymentHeld" AND s."cardVerifiedAt" IS NOT NULL AND s."startDate"<=o."recurringLocalDate" AND (s."stopEffectiveDate" IS NULL OR o."recurringLocalDate"<s."stopEffectiveDate") AND NEW."unitId"=s."unitId" AND NEW."billingPayerUserId"=s."payerUserId" AND NEW."recurringMonth"=substring(o."recurringLocalDate",1,7) AND NEW."requiresAfterPhoto"=p."requiresAfterPhoto" AND NEW."redoOfVisitId" IS NULL,false) THEN RAISE EXCEPTION 'Invalid recurring visit authorization';END IF;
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
