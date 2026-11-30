-- Optional local observations; no anonymous export and no implicit account linkage.
CREATE TABLE "AnonymousAnalyticsConsent" (
 "id" TEXT PRIMARY KEY, "tokenHash" TEXT NOT NULL UNIQUE, "epoch" TEXT NOT NULL,
 "version" TEXT NOT NULL, "allowed" BOOLEAN NOT NULL DEFAULT true,
 "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT clock_timestamp(), "expiresAt" TIMESTAMP(3) NOT NULL,
 "revokedAt" TIMESTAMP(3), "linkedUserId" TEXT REFERENCES "ProductAnalyticsConsent"("userId") ON DELETE CASCADE,
 "linkedAccountEpoch" TEXT, "linkedAt" TIMESTAMP(3), "linkVersion" TEXT,
 CHECK ((allowed AND "revokedAt" IS NULL) OR (NOT allowed AND "revokedAt" IS NOT NULL)),
 CHECK ("tokenHash" ~ '^[a-f0-9]{64}$'),
 CHECK ("expiresAt">"grantedAt" AND "expiresAt"<="grantedAt"+INTERVAL '30 days'),
 CHECK (("linkedUserId" IS NULL AND "linkedAccountEpoch" IS NULL AND "linkedAt" IS NULL AND "linkVersion" IS NULL)
 OR ("linkedUserId" IS NOT NULL AND "linkedAccountEpoch" IS NOT NULL AND "linkedAt" IS NOT NULL AND "linkVersion" IS NOT NULL))
);
CREATE INDEX "AnonymousAnalyticsConsent_linkedUserId_idx" ON "AnonymousAnalyticsConsent"("linkedUserId");
CREATE TABLE "AnonymousAnalyticsEvent" (
 "id" TEXT PRIMARY KEY,"consentId" TEXT NOT NULL REFERENCES "AnonymousAnalyticsConsent"("id") ON DELETE CASCADE,
 "consentEpoch" TEXT NOT NULL,"event" TEXT NOT NULL,"communityId" TEXT NOT NULL,
 "requestId" TEXT,"invitationId" TEXT,"occurredAt" TIMESTAMP(3) NOT NULL DEFAULT clock_timestamp(),
 CHECK ((event='request_viewed' AND "requestId" IS NOT NULL AND "invitationId" IS NULL)
 OR (event='invite_opened' AND "invitationId" IS NOT NULL AND "requestId" IS NULL))
);
CREATE INDEX "AnonymousAnalyticsEvent_consentId_idx" ON "AnonymousAnalyticsEvent"("consentId");
ALTER TABLE "ProductAnalyticsEvent" ADD COLUMN "originAnonymousEventId" TEXT UNIQUE REFERENCES "AnonymousAnalyticsEvent"("id") ON DELETE CASCADE;
CREATE FUNCTION analytics_anonymous_consent_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE account "ProductAnalyticsConsent"; owner_role TEXT;
BEGIN
 IF TG_OP='UPDATE' THEN
  IF ROW(NEW.id,NEW."tokenHash",NEW.epoch,NEW.version,NEW."grantedAt",NEW."expiresAt") IS DISTINCT FROM
     ROW(OLD.id,OLD."tokenHash",OLD.epoch,OLD.version,OLD."grantedAt",OLD."expiresAt")
     OR (OLD."revokedAt" IS NOT NULL AND NEW."revokedAt" IS DISTINCT FROM OLD."revokedAt")
     OR (NOT OLD.allowed AND NEW.allowed) THEN RAISE EXCEPTION 'Immutable anonymous consent'; END IF;
  IF OLD."linkedUserId" IS NOT NULL AND ROW(NEW."linkedUserId",NEW."linkedAccountEpoch",NEW."linkedAt",NEW."linkVersion") IS DISTINCT FROM
     ROW(OLD."linkedUserId",OLD."linkedAccountEpoch",OLD."linkedAt",OLD."linkVersion") THEN RAISE EXCEPTION 'Immutable analytics linkage'; END IF;
 END IF;
 IF NEW."linkedUserId" IS NOT NULL AND (TG_OP='INSERT' OR OLD."linkedUserId" IS NULL) THEN
  SELECT * INTO account FROM "ProductAnalyticsConsent" WHERE "userId"=NEW."linkedUserId";
  SELECT role::text INTO owner_role FROM "User" WHERE id=NEW."linkedUserId";
  IF owner_role IS DISTINCT FROM 'homeowner' OR account."userId" IS NULL OR NOT account.allowed OR account.version<>'product-analytics-v1'
    OR account.epoch<>NEW."linkedAccountEpoch" OR NEW."linkedAt"<account."grantedAt"
    OR NEW."linkedAt"<NEW."grantedAt" OR NEW."linkedAt">clock_timestamp()
    OR NEW."linkedAt">=NEW."expiresAt" OR NOT NEW.allowed OR NEW."revokedAt" IS NOT NULL
    OR NEW."linkVersion"<>'anonymous-link-v1' THEN RAISE EXCEPTION 'Invalid analytics linkage'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER analytics_anonymous_consent_guard BEFORE INSERT OR UPDATE ON "AnonymousAnalyticsConsent" FOR EACH ROW EXECUTE FUNCTION analytics_anonymous_consent_guard();
CREATE FUNCTION analytics_anonymous_event_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE source "AnonymousAnalyticsConsent";
BEGIN
 IF TG_OP='UPDATE' AND NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'Immutable anonymous observation'; END IF;
 SELECT * INTO source FROM "AnonymousAnalyticsConsent" WHERE id=NEW."consentId" FOR UPDATE;
 IF source.id IS NULL OR NOT source.allowed OR source."revokedAt" IS NOT NULL OR source."linkedUserId" IS NOT NULL
   OR source.version<>'anonymous-v1' OR source.epoch<>NEW."consentEpoch" OR source."expiresAt"<=clock_timestamp()
   OR NEW."occurredAt"<source."grantedAt" OR NEW."occurredAt">clock_timestamp() THEN RAISE EXCEPTION 'Anonymous observation lacks current consent'; END IF;
 IF NEW.event='request_viewed' AND NOT EXISTS (
  SELECT 1 FROM "HoaServiceRequest" r JOIN "Community" c ON c.id=r."communityId"
   JOIN "RequestPublicShare" p ON p."requestId"=r.id JOIN "CommunityPublicShare" cp ON cp."communityId"=c.id
  WHERE r.id=NEW."requestId" AND c.id=NEW."communityId" AND c.type='hoa' AND c.status='active'
   AND r.kind='optional_group' AND r.status IN ('collecting_interest','open_for_bids','bidding_closed','awarded','scheduled','in_progress') AND p.enabled=true
 ) THEN RAISE EXCEPTION 'Anonymous request is not public'; END IF;
 IF NEW.event='invite_opened' AND NOT EXISTS (
  SELECT 1 FROM "CommunityInvitation" i JOIN "Community" c ON c.id=i."communityId"
  WHERE i.id=NEW."invitationId" AND c.id=NEW."communityId" AND c.type='hoa' AND c.status='active'
   AND i.role='homeowner' AND i.status='pending' AND i."revokedAt" IS NULL AND (i."expiresAt" IS NULL OR i."expiresAt">clock_timestamp())
 ) THEN RAISE EXCEPTION 'Anonymous invitation is not usable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER analytics_anonymous_event_guard BEFORE INSERT OR UPDATE ON "AnonymousAnalyticsEvent" FOR EACH ROW EXECUTE FUNCTION analytics_anonymous_event_guard();
CREATE FUNCTION analytics_linked_event_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE source "AnonymousAnalyticsConsent"; observation "AnonymousAnalyticsEvent"; account "ProductAnalyticsConsent";
BEGIN
 IF TG_OP='UPDATE' AND ROW(NEW.id,NEW."userId",NEW."consentEpoch",NEW.event,NEW.properties,NEW."occurredAt",NEW."originAnonymousEventId") IS DISTINCT FROM
 ROW(OLD.id,OLD."userId",OLD."consentEpoch",OLD.event,OLD.properties,OLD."occurredAt",OLD."originAnonymousEventId") THEN RAISE EXCEPTION 'Immutable analytics event identity'; END IF;
 IF NEW."originAnonymousEventId" IS NULL OR TG_OP='UPDATE' THEN RETURN NEW; END IF;
 SELECT * INTO account FROM "ProductAnalyticsConsent" WHERE "userId"=NEW."userId" FOR UPDATE;
 SELECT * INTO observation FROM "AnonymousAnalyticsEvent" WHERE id=NEW."originAnonymousEventId";
 SELECT * INTO source FROM "AnonymousAnalyticsConsent" WHERE id=observation."consentId" FOR UPDATE;
 IF NOT EXISTS (SELECT 1 FROM "User" u WHERE u.id=NEW."userId" AND u.role='homeowner')
  OR (observation.event='invite_opened' AND NOT EXISTS (
    SELECT 1 FROM "CommunityInvitation" i JOIN "User" u ON lower(trim(u.email))=lower(trim(i.email))
    WHERE i.id=observation."invitationId" AND i."communityId"=observation."communityId" AND i.role='homeowner' AND i."revokedAt" IS NULL AND u.id=NEW."userId"
  )) OR source.id IS NULL OR account."userId" IS NULL OR NOT account.allowed OR account.version<>'product-analytics-v1'
  OR account.epoch<>NEW."consentEpoch" OR NOT source.allowed OR source."revokedAt" IS NOT NULL
  OR source."expiresAt"<=clock_timestamp() OR source.version<>'anonymous-v1' OR source.epoch<>observation."consentEpoch"
  OR source."linkedUserId" IS DISTINCT FROM NEW."userId" OR source."linkedAccountEpoch" IS DISTINCT FROM account.epoch
  OR source."linkVersion" IS DISTINCT FROM 'anonymous-link-v1' OR source."linkedAt"<account."grantedAt"
  OR observation."occurredAt"<source."grantedAt" OR observation."occurredAt">source."linkedAt"
  OR NEW."occurredAt"<>observation."occurredAt" OR NEW.event<>observation.event
  OR NEW.properties IS DISTINCT FROM jsonb_strip_nulls(jsonb_build_object('communityId',observation."communityId",'requestId',observation."requestId",'role','homeowner'))
 THEN RAISE EXCEPTION 'Unproven anonymous event provenance'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER analytics_linked_event_guard BEFORE INSERT OR UPDATE ON "ProductAnalyticsEvent" FOR EACH ROW EXECUTE FUNCTION analytics_linked_event_guard();
