-- #146: the signed papers behind a service. Additive: one new table.
--
-- The HOA agreement (4.1) promises that a provider has signed its agreement and
-- the promise to the HOA, and has workers' compensation, before it takes orders.
-- Papers are signed outside the app. An administrator records each one here.

CREATE TABLE "SignedPaper" (
  "id" TEXT PRIMARY KEY,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('hoa_agreement','provider_agreement','hoa_promise','workers_comp','w9')),
  "providerUserId" TEXT REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "communityId" TEXT REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  -- Who signed for the other side, or the insurer for workers' compensation.
  "party" TEXT NOT NULL CHECK (length(btrim("party")) BETWEEN 1 AND 200),
  -- First and last day it counts. Only an HOA agreement and workers' compensation end by date.
  "startsOn" DATE NOT NULL,
  "endsOn" DATE,
  "recordedByUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "recordedByName" TEXT NOT NULL,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "withdrawnByUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "withdrawnAt" TIMESTAMP(3),
  CONSTRAINT "SignedPaper_parties_check" CHECK (
    ("providerUserId" IS NOT NULL) = ("kind" <> 'hoa_agreement') AND
    ("communityId" IS NOT NULL) = ("kind" IN ('hoa_agreement','hoa_promise'))),
  CONSTRAINT "SignedPaper_dates_check" CHECK (
    ("endsOn" IS NOT NULL) = ("kind" IN ('hoa_agreement','workers_comp')) AND ("endsOn" IS NULL OR "endsOn" >= "startsOn"))
);
CREATE INDEX "SignedPaper_providerUserId_kind_idx" ON "SignedPaper"("providerUserId","kind");
CREATE INDEX "SignedPaper_communityId_kind_idx" ON "SignedPaper"("communityId","kind");
CREATE INDEX "SignedPaper_endsOn_idx" ON "SignedPaper"("endsOn");

-- A record is permanent. A mistake is withdrawn, once, and stays visible in the table.
CREATE FUNCTION signed_paper_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE editor TEXT;
BEGIN
 IF TG_OP='DELETE' THEN
  IF pg_trigger_depth()>1 THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'A signed paper is a permanent record';
 END IF;
 IF TG_OP='UPDATE' AND pg_trigger_depth()>1
  AND (NEW."recordedByUserId" IS NULL OR NEW."recordedByUserId"=OLD."recordedByUserId")
  AND (NEW."withdrawnByUserId" IS NULL OR NEW."withdrawnByUserId"=OLD."withdrawnByUserId")
  AND (to_jsonb(NEW)-'recordedByUserId'-'withdrawnByUserId')=(to_jsonb(OLD)-'recordedByUserId'-'withdrawnByUserId') THEN RETURN NEW; END IF;
 editor:=CASE WHEN TG_OP='INSERT' THEN NEW."recordedByUserId" ELSE NEW."withdrawnByUserId" END;
 IF NOT EXISTS(SELECT 1 FROM "User" u JOIN "AdminAccessGrant" g ON g."userId"=u."id" WHERE u."id"=editor AND u."role"='admin' AND g."status"='active') THEN
  RAISE EXCEPTION 'Only an active admin records a signed paper';
 END IF;
 IF TG_OP='INSERT' THEN
  IF NEW."withdrawnAt" IS NOT NULL OR NEW."withdrawnByUserId" IS NOT NULL THEN RAISE EXCEPTION 'A new paper is not withdrawn'; END IF;
  NEW."recordedAt":=clock_timestamp();
  RETURN NEW;
 END IF;
 IF OLD."withdrawnAt" IS NOT NULL OR NEW."withdrawnAt" IS NULL
  OR (to_jsonb(NEW)-'withdrawnAt'-'withdrawnByUserId')<>(to_jsonb(OLD)-'withdrawnAt'-'withdrawnByUserId') THEN
  RAISE EXCEPTION 'A signed paper can only be withdrawn';
 END IF;
 NEW."withdrawnAt":=clock_timestamp();
 RETURN NEW;
END $$;
CREATE TRIGGER "SignedPaper_guard" BEFORE INSERT OR UPDATE OR DELETE ON "SignedPaper" FOR EACH ROW EXECUTE FUNCTION signed_paper_guard();
