-- Whether a resident owns or rents their home (#144). Additive: one new table.
-- The HOA never sees it. A renter's answer keeps the exact confirmation they accepted.
CREATE TABLE "HomeResidency" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "membershipId" TEXT NOT NULL REFERENCES "CommunityMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "unitId" TEXT NOT NULL REFERENCES "CommunityUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "residency" TEXT NOT NULL CHECK ("residency" IN ('own','rent')),
  "renterConfirmation" TEXT CHECK (length(btrim("renterConfirmation")) BETWEEN 1 AND 500),
  "answeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Set when the resident changes the answer, leaves or moves to another home.
  "endedAt" TIMESTAMP(3),
  CONSTRAINT "HomeResidency_renter_confirms" CHECK (("residency"='rent')=("renterConfirmation" IS NOT NULL))
);
CREATE UNIQUE INDEX "HomeResidency_current" ON "HomeResidency"("membershipId") WHERE "endedAt" IS NULL;
CREATE INDEX "HomeResidency_membershipId_idx" ON "HomeResidency"("membershipId");
CREATE INDEX "HomeResidency_unitId_idx" ON "HomeResidency"("unitId");

CREATE FUNCTION home_residency_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  IF pg_trigger_depth()>1 THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'A home answer is kept as a record';
 END IF;
 IF TG_OP='UPDATE' THEN
  IF OLD."endedAt" IS NULL AND NEW."endedAt" IS NOT NULL AND (to_jsonb(NEW)-'endedAt')=(to_jsonb(OLD)-'endedAt') THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'A home answer can only be ended';
 END IF;
 PERFORM 1 FROM "CommunityMembership" WHERE "id"=NEW."membershipId" AND "status"='active' AND "unitId"=NEW."unitId" FOR SHARE;
 IF NOT FOUND OR NEW."endedAt" IS NOT NULL THEN RAISE EXCEPTION 'Only a current resident answers for their home'; END IF;
 NEW."answeredAt":=clock_timestamp();
 RETURN NEW;
END $$;
CREATE TRIGGER "HomeResidency_guard" BEFORE INSERT OR UPDATE OR DELETE ON "HomeResidency" FOR EACH ROW EXECUTE FUNCTION home_residency_guard();

-- Nothing personal passes to the next occupant: the answer ends, and the entry
-- notes (gate and door codes) of the home they left are cleared.
CREATE FUNCTION bundleen_end_home_residency() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE "HomeResidency" SET "endedAt"=CURRENT_TIMESTAMP WHERE "membershipId"=NEW."id" AND "endedAt" IS NULL AND (NEW."status"<>'active' OR NEW."unitId" IS DISTINCT FROM "unitId");
 IF OLD."unitId" IS NOT NULL AND (NEW."status"='removed' OR NEW."unitId" IS DISTINCT FROM OLD."unitId") THEN
  UPDATE "CommunityUnit" SET "accessNotes"=NULL WHERE "id"=OLD."unitId" AND "accessNotes" IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM "CommunityMembership" m WHERE m."unitId"=OLD."unitId" AND m."status"='active' AND m."id"<>NEW."id");
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "CommunityMembership_end_home_residency" AFTER UPDATE OF "status","unitId" ON "CommunityMembership"
 FOR EACH ROW WHEN (OLD."status" IS DISTINCT FROM NEW."status" OR OLD."unitId" IS DISTINCT FROM NEW."unitId") EXECUTE FUNCTION bundleen_end_home_residency();
