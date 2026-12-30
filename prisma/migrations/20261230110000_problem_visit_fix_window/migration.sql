-- Problem visits (#132): the provider has 48 hours to fix a reported visit. If it
-- does not, the visit is left off the resident's bill. Additive only.
ALTER TABLE "ServiceQualityClaim"
 ADD COLUMN "complaint" TEXT CHECK (length("complaint") BETWEEN 1 AND 200),
 ADD COLUMN "fixDueAt" TIMESTAMP(3) CHECK ("fixDueAt">"createdAt");
ALTER TABLE "ServiceQualityClaim" DROP CONSTRAINT "ServiceQualityClaim_resolution_check";
ALTER TABLE "ServiceQualityClaim" ADD CONSTRAINT "ServiceQualityClaim_resolution_check" CHECK ("resolution" IN ('reported','redo_pending','refund_pending','redo_complete','refund_complete','not_charged','declined'));
ALTER TABLE "ServiceQualityClaim" DROP CONSTRAINT "ServiceQualityClaim_check2";
ALTER TABLE "ServiceQualityClaim" ADD CONSTRAINT "ServiceQualityClaim_check2" CHECK (("resolvedAt" IS NOT NULL)=("resolution" IN ('redo_complete','refund_complete','not_charged','declined')));

CREATE FUNCTION bundleen_visit_not_charged(visit_id text) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT EXISTS(SELECT 1 FROM "ServiceQualityClaim" WHERE "visitId"=visit_id AND "resolution"='not_charged')
$$;

-- No charge while a report is open, and none for a visit nobody fixed.
CREATE FUNCTION recurring_charge_line_problem_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM "ServiceQualityClaim" WHERE "visitId"=NEW."visitId" AND "resolution" IN ('reported','redo_pending','refund_pending','not_charged')) THEN RAISE EXCEPTION 'A visit with an open or unfixed problem report cannot be charged'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER recurring_charge_line_problem_guard BEFORE INSERT ON "RecurringChargeLine" FOR EACH ROW EXECUTE FUNCTION recurring_charge_line_problem_guard();

CREATE OR REPLACE FUNCTION public.recurring_bill_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE p "RecurringPlan"; s "RecurringSubscription"; total bigint;
BEGIN
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId";
 PERFORM 1 FROM "ServiceAgreement" WHERE "id"=p."agreementId" FOR UPDATE;
 SELECT * INTO p FROM "RecurringPlan" WHERE "id"=NEW."planId" FOR UPDATE;
 SELECT * INTO s FROM "RecurringSubscription" WHERE "id"=NEW."subscriptionId";
 IF NOT COALESCE(p."billingMode"='monthly' AND s."planId"=p."id" AND s."unitId"=NEW."unitId" AND s."payerUserId"=NEW."payerUserId" AND p."timezone"=NEW."timezone" AND p."currency"=NEW."currency" AND NEW."month"~'^\d{4}-(0[1-9]|1[0-2])$' AND (((NEW."month"||'-01')::date+interval '1 month') AT TIME ZONE p."timezone")<=clock_timestamp(),false) THEN RAISE EXCEPTION 'Invalid ended recurring month';END IF;
 IF EXISTS(SELECT 1 FROM "ServiceVisit" WHERE "recurringSubscriptionId"=s."id" AND "recurringMonth"=NEW."month" AND "status" NOT IN ('completed','skipped','blocked','cancelled')) THEN RAISE EXCEPTION 'Recurring month has unresolved service';END IF;
 IF EXISTS(SELECT 1 FROM "ServiceVisit" v JOIN "ServiceQualityClaim" q ON q."visitId"=v."id" WHERE v."recurringSubscriptionId"=s."id" AND v."recurringMonth"=NEW."month" AND q."resolution" IN ('reported','redo_pending','refund_pending')) THEN RAISE EXCEPTION 'Recurring month has an open problem report';END IF;
 SELECT coalesce(sum(CASE WHEN "status"='completed' AND NOT bundleen_visit_not_charged("id") THEN "allocatedVisitCents" ELSE 0 END),0) INTO total FROM "ServiceVisit" WHERE "recurringSubscriptionId"=s."id" AND "recurringMonth"=NEW."month" AND "redoOfVisitId" IS NULL;
 IF NEW."amountCents"<>total OR total>s."monthlyCapCents" THEN RAISE EXCEPTION 'Recurring bill exceeds completed allocations';END IF;
 NEW."sealedAt":=clock_timestamp();RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.recurring_bill_line_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE b "RecurringMonthlyBill"; v "ServiceVisit";
BEGIN
 SELECT * INTO b FROM "RecurringMonthlyBill" WHERE "id"=NEW."billId";
 SELECT * INTO v FROM "ServiceVisit" WHERE "id"=NEW."visitId";
 IF NOT COALESCE(v."recurringSubscriptionId"=b."subscriptionId" AND v."recurringMonth"=b."month" AND v."unitId"=b."unitId" AND v."billingPayerUserId"=b."payerUserId" AND v."redoOfVisitId" IS NULL AND NEW."allocatedCents"=v."allocatedVisitCents" AND NEW."statusAtSeal"=v."status"::text AND NEW."completedAt" IS NOT DISTINCT FROM v."completedAt" AND NEW."amountCents"=(CASE WHEN v."status"='completed' AND NOT bundleen_visit_not_charged(v."id") THEN v."allocatedVisitCents" ELSE 0 END),false) THEN RAISE EXCEPTION 'Recurring bill constituent mismatch';END IF;RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.recurring_redo_complete_identity()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE oid text; o "ServiceOccurrence"; child "ServiceVisit"; n integer;
BEGIN
 IF TG_TABLE_NAME='ServiceOccurrence' THEN oid:=NEW.id;
 ELSIF TG_OP='DELETE' THEN oid:=OLD."occurrenceId";
 ELSE oid:=NEW."occurrenceId"; END IF;
 SELECT * INTO o FROM "ServiceOccurrence" WHERE id=oid;
 IF o."recurringRedoOfVisitId" IS NULL THEN RETURN NULL; END IF;
 SELECT count(*) INTO n FROM "ServiceVisit" WHERE "occurrenceId"=oid;
 SELECT * INTO child FROM "ServiceVisit" WHERE "occurrenceId"=oid;
 IF n<>1 OR child."redoOfVisitId" IS DISTINCT FROM o."recurringRedoOfVisitId" OR child."allocatedVisitCents" IS DISTINCT FROM 0 OR NOT EXISTS(SELECT 1 FROM "ServiceQualityClaim" WHERE "visitId"=o."recurringRedoOfVisitId" AND "redoVisitId"=child.id AND resolution IN('redo_pending','redo_complete','not_charged') AND "refundOperationId" IS NULL AND "recurringRefundOperationId" IS NULL) THEN RAISE EXCEPTION 'Recurring redo occurrence requires its unique linked no-charge visit'; END IF;
 RETURN NULL;
END $function$;

CREATE OR REPLACE FUNCTION public.bundleen_quality_financial_identity()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE v "ServiceVisit"%ROWTYPE; p "StripeTestPayment"%ROWTYPE; r "StripeTestRefund"%ROWTYPE; redo "ServiceVisit"%ROWTYPE; rr "RecurringChargeRefund"; rc "RecurringCharge"; rl "RecurringChargeLine";
BEGIN
 SELECT * INTO v FROM "ServiceVisit" WHERE "id"=NEW."visitId" FOR UPDATE;
 SELECT * INTO p FROM "StripeTestPayment" WHERE "visitId"=NEW."visitId" FOR UPDATE;
 IF TG_OP='INSERT' THEN
  NEW."financialPayerUserId":=v."billingPayerUserId";
  IF NEW."resolution"<>'reported' OR NEW."recurringRefundOperationId" IS NOT NULL OR NEW."refundOperationId" IS NOT NULL OR NEW."redoVisitId" IS NOT NULL THEN RAISE EXCEPTION 'New claims require intake before resolution'; END IF;
 ELSE
  IF ROW(NEW."visitId",NEW."ticketId",NEW."requesterUserId",NEW."providerUserId",NEW."financialPayerUserId",NEW."fixDueAt",NEW."complaint") IS DISTINCT FROM ROW(OLD."visitId",OLD."ticketId",OLD."requesterUserId",OLD."providerUserId",OLD."financialPayerUserId",OLD."fixDueAt",OLD."complaint") THEN RAISE EXCEPTION 'Claim identity is immutable'; END IF;
  IF OLD."recurringRefundOperationId" IS NOT NULL AND NEW."recurringRefundOperationId" IS DISTINCT FROM OLD."recurringRefundOperationId" THEN RAISE EXCEPTION 'Recurring claim execution identity is immutable'; END IF;
  IF OLD."refundOperationId" IS NOT NULL AND NEW."refundOperationId" IS DISTINCT FROM OLD."refundOperationId" OR OLD."redoVisitId" IS NOT NULL AND NEW."redoVisitId" IS DISTINCT FROM OLD."redoVisitId" THEN RAISE EXCEPTION 'Claim execution identity is immutable'; END IF;
  IF OLD."resolvedAt" IS NOT NULL AND ROW(NEW."resolution",NEW."resolvedAt") IS DISTINCT FROM ROW(OLD."resolution",OLD."resolvedAt") THEN RAISE EXCEPTION 'Resolved claim is immutable'; END IF;
 END IF;
 IF NEW."refundOperationId" IS NOT NULL THEN
  SELECT * INTO r FROM "StripeTestRefund" WHERE "id"=NEW."refundOperationId";
  IF NOT COALESCE(r."visitId"=NEW."visitId" AND r."reason"='service_quality' AND p."residentUserId"=NEW."financialPayerUserId" AND NEW."resolution" IN ('refund_pending','refund_complete') AND NEW."redoVisitId" IS NULL,false) THEN RAISE EXCEPTION 'Claim refund identity does not match'; END IF;
 END IF;
 IF NEW."recurringRefundOperationId" IS NOT NULL THEN
  SELECT * INTO rr FROM "RecurringChargeRefund" WHERE id=NEW."recurringRefundOperationId";
  SELECT * INTO rl FROM "RecurringChargeLine" WHERE id=rr."lineId";
  SELECT * INTO rc FROM "RecurringCharge" WHERE id=rr."chargeId";
  IF NOT COALESCE(rl."visitId"=NEW."visitId" AND rl."chargeId"=rc.id AND rr.reason='service_quality' AND rc."payerUserId"=NEW."financialPayerUserId" AND NEW.resolution IN('refund_pending','refund_complete') AND NEW."redoVisitId" IS NULL AND NEW."refundOperationId" IS NULL,false) THEN RAISE EXCEPTION 'Recurring claim refund mismatch'; END IF;
 END IF;
 IF NEW."redoVisitId" IS NOT NULL THEN
  SELECT * INTO redo FROM "ServiceVisit" WHERE "id"=NEW."redoVisitId";
  IF NOT COALESCE(redo."redoOfVisitId"=NEW."visitId" AND NEW."resolution" IN ('redo_pending','redo_complete','not_charged') AND NEW."refundOperationId" IS NULL AND NEW."recurringRefundOperationId" IS NULL,false) THEN RAISE EXCEPTION 'Claim redo identity does not match'; END IF;
 END IF;
 IF NEW."resolution"='refund_complete' AND NEW."recurringRefundOperationId" IS NULL AND NOT COALESCE(r."state"='succeeded' AND r."stripeRefundId" IS NOT NULL AND (r."reversalCents"=0 OR r."stripeReversalId" IS NOT NULL),false) THEN RAISE EXCEPTION 'Refund and required reversal must finish'; END IF;
 IF NEW."resolution"='refund_complete' AND NEW."recurringRefundOperationId" IS NOT NULL AND NOT COALESCE(rr.status='succeeded' AND rr."stripeRefundId" IS NOT NULL AND (rr."providerReversalCents"=0 OR rr."stripeReversalId" IS NOT NULL),false) THEN RAISE EXCEPTION 'Recurring refund and reversal must finish'; END IF;
 IF NEW."resolution"='redo_complete' AND NOT COALESCE(redo."status"::text='completed' AND redo."completedAt" IS NOT NULL,false) THEN RAISE EXCEPTION 'Redo must actually complete'; END IF;
 -- Not charged: only a plan visit that is on no bill yet, and either an administrator chose it or nobody fixed it in time.
 IF NEW."resolution"='not_charged' AND OLD."resolution"<>'not_charged' THEN
  IF v."recurringSubscriptionId" IS NULL OR v."redoOfVisitId" IS NOT NULL OR EXISTS(SELECT 1 FROM "RecurringChargeLine" WHERE "visitId"=v."id") OR EXISTS(SELECT 1 FROM "RecurringBillLine" WHERE "visitId"=v."id" AND "amountCents">0) THEN RAISE EXCEPTION 'A billed visit needs a refund'; END IF;
  IF OLD."resolution"<>'refund_pending' AND NOT COALESCE((clock_timestamp() AT TIME ZONE 'UTC')>NEW."fixDueAt" AND NOT COALESCE(redo."status"::text='completed' AND redo."completedAt"<=NEW."fixDueAt",false),false) THEN RAISE EXCEPTION 'The provider still has time to fix this visit'; END IF;
 END IF;
 IF NEW."resolution"='declined' AND OLD."resolution" NOT IN ('reported','declined') THEN RAISE EXCEPTION 'Only a new report can be declined'; END IF;
 RETURN NEW;
END $function$;
