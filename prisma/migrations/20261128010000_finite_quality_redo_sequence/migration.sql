-- Historical column/function names retained for compatibility. The unique
-- recurringRedoOfVisitId marker now authorizes either finite or recurring
-- no-charge quality redo occurrences; it never expands ordinary finite work.
-- All existing child/deferred claim identity and billing exclusions remain.
CREATE OR REPLACE FUNCTION recurring_redo_occurrence_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v "ServiceVisit"; original "ServiceOccurrence";
BEGIN
 IF TG_OP='DELETE' THEN
  IF OLD."recurringRedoOfVisitId" IS NOT NULL THEN RAISE EXCEPTION 'Recurring redo audit cannot be deleted'; END IF;
  RETURN OLD;
 END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW."recurringRedoOfVisitId" IS DISTINCT FROM OLD."recurringRedoOfVisitId" OR (OLD."recurringRedoOfVisitId" IS NOT NULL AND (NEW."agreementId",NEW."serviceDate",NEW.sequence) IS DISTINCT FROM (OLD."agreementId",OLD."serviceDate",OLD.sequence)) THEN RAISE EXCEPTION 'Recurring redo occurrence identity is immutable'; END IF;
  RETURN NEW;
 END IF;
 IF NEW."recurringRedoOfVisitId" IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO v FROM "ServiceVisit" WHERE id=NEW."recurringRedoOfVisitId" FOR SHARE;
 SELECT * INTO original FROM "ServiceOccurrence" WHERE id=v."occurrenceId";
 PERFORM id FROM "ServiceAgreement" WHERE id=NEW."agreementId" FOR UPDATE;
 IF v.id IS NULL OR v."redoOfVisitId" IS NOT NULL OR v.status<>'completed' OR v."completedAt" IS NULL OR ((v."recurringSubscriptionId" IS NULL AND (original."recurringPlanId" IS NOT NULL OR original."recurringLocalDate" IS NOT NULL)) OR (v."recurringSubscriptionId" IS NOT NULL AND original."recurringPlanId" IS NULL)) OR original."recurringRedoOfVisitId" IS NOT NULL OR original."agreementId" IS DISTINCT FROM NEW."agreementId" OR NEW."recurringPlanId" IS NOT NULL OR NEW."recurringLocalDate" IS NOT NULL OR NEW.status<>'planned' OR NEW."closedAt" IS NOT NULL OR NEW."serviceDate"<clock_timestamp() OR NOT EXISTS(SELECT 1 FROM "ServiceQualityClaim" WHERE "visitId"=v.id AND resolution='redo_pending' AND "refundOperationId" IS NULL AND "recurringRefundOperationId" IS NULL) THEN RAISE EXCEPTION 'Recurring redo occurrence requires original completed service and an open redo claim'; END IF;
 RETURN NEW;
END $$;
