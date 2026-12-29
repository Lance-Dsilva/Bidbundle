-- Who approved a resident announcement, when, and the exact text (#124).
-- Additive: one new append-only table. No existing row changes.
CREATE TABLE "CommunityAnnouncementApproval" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "communityId" TEXT NOT NULL REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "serviceKey" TEXT NOT NULL CHECK ("serviceKey" ~ '^[a-z][a-z0-9_]{1,39}$'),
  "textHash" TEXT NOT NULL CHECK ("textHash" ~ '^[a-f0-9]{64}$'),
  "text" JSONB NOT NULL CHECK (jsonb_typeof("text")='object'),
  -- The name stays if the person's account is later deleted.
  "approvedByUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "approvedByName" TEXT NOT NULL CHECK (length(btrim("approvedByName")) BETWEEN 1 AND 200),
  "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "CommunityAnnouncementApproval_communityId_serviceKey_textHa_key" ON "CommunityAnnouncementApproval"("communityId","serviceKey","textHash");
CREATE INDEX "CommunityAnnouncementApproval_approvedByUserId_idx" ON "CommunityAnnouncementApproval"("approvedByUserId");

CREATE FUNCTION community_announcement_approval_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  PERFORM 1 FROM "CommunityStaffAssignment" WHERE "userId"=NEW."approvedByUserId" AND "communityId"=NEW."communityId" AND "role"='hoa_manager' AND "status"='active' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only an active manager of this HOA approves its announcement'; END IF;
  NEW."approvedAt":=clock_timestamp();
  RETURN NEW;
 END IF;
 -- Only account or community deletion, through a foreign key, may touch a record.
 IF TG_OP='UPDATE' AND NEW."approvedByUserId" IS NULL AND pg_trigger_depth()>1 AND (to_jsonb(NEW)-'approvedByUserId')=(to_jsonb(OLD)-'approvedByUserId') THEN RETURN NEW; END IF;
 IF TG_OP='DELETE' AND pg_trigger_depth()>1 THEN RETURN OLD; END IF;
 RAISE EXCEPTION 'An announcement approval is a permanent record';
END $$;
CREATE TRIGGER "CommunityAnnouncementApproval_guard" BEFORE INSERT OR UPDATE OR DELETE ON "CommunityAnnouncementApproval" FOR EACH ROW EXECUTE FUNCTION community_announcement_approval_guard();
