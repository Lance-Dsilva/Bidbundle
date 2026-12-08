-- #122: pool care (and later every recurring service) on the shared template
-- format from #121. Additive except for one reviewed function replacement.
--
-- * HoaServiceRequest gains the template key, a frozen snapshot of the
--   template content and its hash. They are set together at creation and never
--   change. Template requests are optional HOA services, never v1 pool
--   templates, never price-ladder or capped-enrollment requests, and never
--   collect interest before bidding (residents join after the award).
-- * ServiceBidRateCard: the provider's rate card for each bid version
--   (append only, like ServiceBidRevision).
-- * ServiceAgreementRateCard: the awarded template and rate card, frozen.
-- * bundleen_validate_service_bid_mutation is replaced with its exact current
--   body plus one branch: an accepted bid may be a rate card when its card for
--   that version exists. Every other rule is unchanged.

ALTER TABLE "HoaServiceRequest"
  ADD COLUMN "serviceTemplateKey" TEXT,
  ADD COLUMN "serviceTemplateSnapshot" JSONB,
  ADD COLUMN "serviceTemplateHash" TEXT,
  ADD CONSTRAINT "HoaServiceRequest_service_template_shape" CHECK (
    ("serviceTemplateKey" IS NULL AND "serviceTemplateSnapshot" IS NULL AND "serviceTemplateHash" IS NULL) OR
    -- COALESCE: a CHECK that evaluates to NULL would pass, so a missing part must fail.
    COALESCE("serviceTemplateKey" ~ '^[a-z][a-z0-9_]{1,39}$'
      AND jsonb_typeof("serviceTemplateSnapshot") = 'object'
      AND "serviceTemplateSnapshot"->>'serviceKey' = "serviceTemplateKey"
      AND "serviceTemplateSnapshot"->>'category' = "category"
      AND "serviceTemplateHash" ~ '^[a-f0-9]{64}$'
      AND "poolTemplate" IS NULL
      AND "kind" = 'optional_group'
      AND "stripeTestEnrollmentRequired" = false
      AND "enrollmentClosesAt" IS NULL AND "minHomes" IS NULL AND "maxHomes" IS NULL
      AND "status" <> 'collecting_interest', false));

CREATE FUNCTION bundleen_service_template_request_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF ROW(NEW."serviceTemplateKey", NEW."serviceTemplateSnapshot", NEW."serviceTemplateHash") IS DISTINCT FROM
     ROW(OLD."serviceTemplateKey", OLD."serviceTemplateSnapshot", OLD."serviceTemplateHash") THEN
    RAISE EXCEPTION 'The service template is fixed when the request is created'
      USING ERRCODE = 'P1702', CONSTRAINT = 'HoaServiceRequest_service_template_immutable';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "HoaServiceRequest_service_template_immutable" BEFORE UPDATE ON "HoaServiceRequest"
  FOR EACH ROW EXECUTE FUNCTION bundleen_service_template_request_guard();

CREATE FUNCTION bundleen_service_template_no_ladder() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS(SELECT 1 FROM "HoaServiceRequest" WHERE "id" = NEW."requestId" AND "serviceTemplateKey" IS NOT NULL) THEN
    RAISE EXCEPTION 'Service-template requests are priced by rate cards, not a price ladder'
      USING ERRCODE = 'P1701', CONSTRAINT = 'PriceLadderCommitment_no_service_template';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "PriceLadderCommitment_no_service_template" BEFORE INSERT OR UPDATE ON "PriceLadderCommitment"
  FOR EACH ROW EXECUTE FUNCTION bundleen_service_template_no_ladder();

CREATE TABLE "ServiceBidRateCard" (
  "id" TEXT PRIMARY KEY,
  "bidId" TEXT NOT NULL REFERENCES "ServiceBid"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "bidVersion" INTEGER NOT NULL CHECK ("bidVersion" >= 1),
  "serviceKey" TEXT NOT NULL,
  "templateHash" TEXT NOT NULL,
  "rateCard" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "ServiceBidRateCard_bidId_bidVersion_key" ON "ServiceBidRateCard"("bidId", "bidVersion");

-- Tier prices: whole cents, 1..50,000,000, never rising as more homes join.
-- Answer adjustments are checked against the template by the application.
CREATE FUNCTION bundleen_rate_card_tiers_valid(card JSONB) RETURNS BOOLEAN LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE k TEXT; v NUMERIC; previous NUMERIC := NULL;
BEGIN
  IF jsonb_typeof(card) <> 'object' OR jsonb_typeof(card->'tierCents') <> 'object' OR jsonb_typeof(card->'adjustmentCents') <> 'object'
     OR (SELECT count(*) FROM jsonb_object_keys(card->'tierCents')) <> 4 THEN RETURN false; END IF;
  FOREACH k IN ARRAY ARRAY['3_5', '6_9', '10_19', '20_plus'] LOOP
    IF jsonb_typeof(card->'tierCents'->k) IS DISTINCT FROM 'number' THEN RETURN false; END IF;
    v := (card->'tierCents'->>k)::NUMERIC;
    IF v <> trunc(v) OR v < 1 OR v > 50000000 OR (previous IS NOT NULL AND v > previous) THEN RETURN false; END IF;
    previous := v;
  END LOOP;
  RETURN true;
END $$;

CREATE FUNCTION bundleen_protect_bid_rate_card() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE b "ServiceBid"%ROWTYPE; r "HoaServiceRequest"%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO b FROM "ServiceBid" WHERE "id" = NEW."bidId" FOR SHARE;
    SELECT * INTO r FROM "HoaServiceRequest" WHERE "id" = b."requestId";
    IF NOT FOUND OR b."version" <> NEW."bidVersion" OR b."pricingBasis" <> 'rate_card'
       OR r."serviceTemplateKey" IS DISTINCT FROM NEW."serviceKey" OR r."serviceTemplateHash" IS DISTINCT FROM NEW."templateHash"
       OR NEW."rateCard"->>'serviceKey' IS DISTINCT FROM NEW."serviceKey" OR NOT bundleen_rate_card_tiers_valid(NEW."rateCard")
       OR b."perHomeCents" IS DISTINCT FROM (NEW."rateCard"->'tierCents'->>'3_5')::INTEGER
       OR b."amountCents" <> b."perHomeCents" OR b."currency" <> 'usd' THEN
      RAISE EXCEPTION 'Rate card must match the exact current bid and its template request'
        USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBidRateCard_matches_bid';
    END IF;
    RETURN NEW;
  END IF;
  -- Cascading deletion keeps existing account/request deletion semantics.
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'Bid rate cards are append only' USING ERRCODE = 'P1702';
END $$;
CREATE TRIGGER "ServiceBidRateCard_append_only" BEFORE INSERT OR UPDATE OR DELETE ON "ServiceBidRateCard"
  FOR EACH ROW EXECUTE FUNCTION bundleen_protect_bid_rate_card();
CREATE TRIGGER "ServiceBidRateCard_no_truncate" BEFORE TRUNCATE ON "ServiceBidRateCard"
  FOR EACH STATEMENT EXECUTE FUNCTION bundleen_protect_bid_rate_card();

-- Checked at commit: a template request takes only rate-card bids, each
-- submitted or accepted version has its card, and no other request takes them.
CREATE FUNCTION bundleen_service_template_bid_shape() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE template_key TEXT; current_bid "ServiceBid"%ROWTYPE;
BEGIN
  SELECT * INTO current_bid FROM "ServiceBid" WHERE "id" = NEW."id";
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT "serviceTemplateKey" INTO template_key FROM "HoaServiceRequest" WHERE "id" = current_bid."requestId";
  IF template_key IS NOT NULL THEN
    IF current_bid."pricingBasis" <> 'rate_card' OR current_bid."poolQuote" IS NOT NULL THEN
      RAISE EXCEPTION 'A service-template request takes rate-card bids only'
        USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBid_service_template_rate_card';
    END IF;
    IF current_bid."status" IN ('submitted', 'accepted') AND NOT EXISTS(
         SELECT 1 FROM "ServiceBidRateCard" c WHERE c."bidId" = current_bid."id" AND c."bidVersion" = current_bid."version") THEN
      RAISE EXCEPTION 'A rate-card bid needs its rate card for the current version'
        USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBid_service_template_rate_card';
    END IF;
  ELSIF current_bid."pricingBasis" = 'rate_card' THEN
    RAISE EXCEPTION 'Rate-card bids require a service-template request'
      USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBid_service_template_rate_card';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER "ServiceBid_service_template_rate_card" AFTER INSERT OR UPDATE ON "ServiceBid"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION bundleen_service_template_bid_shape();

CREATE TABLE "ServiceAgreementRateCard" (
  "agreementId" TEXT PRIMARY KEY REFERENCES "ServiceAgreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "bidId" TEXT NOT NULL,
  "bidVersion" INTEGER NOT NULL,
  "serviceKey" TEXT NOT NULL,
  "templateHash" TEXT NOT NULL,
  "templateSnapshot" JSONB NOT NULL,
  "rateCard" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE FUNCTION bundleen_protect_agreement_rate_card() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a "ServiceAgreement"%ROWTYPE; b "ServiceBid"%ROWTYPE; r "HoaServiceRequest"%ROWTYPE; c "ServiceBidRateCard"%ROWTYPE;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'An awarded rate card cannot change' USING ERRCODE = 'P1702';
  END IF;
  SELECT * INTO a FROM "ServiceAgreement" WHERE "id" = NEW."agreementId" FOR SHARE;
  SELECT * INTO b FROM "ServiceBid" WHERE "id" = a."bidId";
  SELECT * INTO r FROM "HoaServiceRequest" WHERE "id" = a."requestId";
  SELECT * INTO c FROM "ServiceBidRateCard" WHERE "bidId" = b."id" AND "bidVersion" = b."version";
  IF a."id" IS NULL OR c."id" IS NULL OR NEW."bidId" <> a."bidId" OR b."status" <> 'accepted' OR NEW."bidVersion" <> b."version"
     OR NEW."rateCard" IS DISTINCT FROM c."rateCard" OR NEW."serviceKey" <> c."serviceKey" OR NEW."templateHash" <> c."templateHash"
     OR NEW."templateSnapshot" IS DISTINCT FROM r."serviceTemplateSnapshot" OR NEW."templateHash" <> r."serviceTemplateHash"
     OR a."pricingBasis" <> 'rate_card' OR a."perHomeCents" IS DISTINCT FROM b."perHomeCents" OR a."amountCents" <> b."amountCents"
     OR a."lockedHomeCount" <> 0 THEN
    RAISE EXCEPTION 'Awarded rate card must match the accepted bid version and its template'
      USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceAgreementRateCard_matches_award';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "ServiceAgreementRateCard_immutable" BEFORE INSERT OR UPDATE OR DELETE ON "ServiceAgreementRateCard"
  FOR EACH ROW EXECUTE FUNCTION bundleen_protect_agreement_rate_card();
CREATE TRIGGER "ServiceAgreementRateCard_no_truncate" BEFORE TRUNCATE ON "ServiceAgreementRateCard"
  FOR EACH STATEMENT EXECUTE FUNCTION bundleen_protect_agreement_rate_card();

-- Checked at commit: an award on a template request carries its frozen card.
CREATE FUNCTION bundleen_service_template_agreement_shape() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS(SELECT 1 FROM "HoaServiceRequest" WHERE "id" = NEW."requestId" AND "serviceTemplateKey" IS NOT NULL) THEN
    IF NOT EXISTS(SELECT 1 FROM "ServiceAgreementRateCard" WHERE "agreementId" = NEW."id") THEN
      RAISE EXCEPTION 'A service-template award needs its frozen rate card'
        USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceAgreement_service_template_rate_card';
    END IF;
  ELSIF NEW."pricingBasis" = 'rate_card' THEN
    RAISE EXCEPTION 'Rate-card awards require a service-template request'
      USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceAgreement_service_template_rate_card';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER "ServiceAgreement_service_template_rate_card" AFTER INSERT ON "ServiceAgreement"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION bundleen_service_template_agreement_shape();

CREATE OR REPLACE FUNCTION public.bundleen_validate_service_bid_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  request_state "HoaRequestStatus";
  closes_at TIMESTAMP(3);
  target_community TEXT;
  ladder "PriceLadderCommitment"%ROWTYPE;
  homes INTEGER;
  ladder_valid BOOLEAN:=false;
  rate_card_valid BOOLEAN:=false;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (to_jsonb(NEW) - 'updatedAt') IS NOT DISTINCT FROM (to_jsonb(OLD) - 'updatedAt') THEN
      RETURN NEW;
    END IF;
    IF NEW."requestId" IS DISTINCT FROM OLD."requestId"
       OR NEW."providerUserId" IS DISTINCT FROM OLD."providerUserId"
       OR NEW."vendorInvitationId" IS DISTINCT FROM OLD."vendorInvitationId" THEN
      RAISE EXCEPTION 'Bid identity cannot change'
        USING ERRCODE = 'P1701', CONSTRAINT = 'ServiceBid_identity_immutable';
    END IF;
  END IF;

  SELECT "status", "biddingClosesAt", "communityId"
  INTO request_state, closes_at, target_community
  FROM "HoaServiceRequest" WHERE "id" = NEW."requestId" FOR UPDATE;

  SELECT * INTO ladder FROM "PriceLadderCommitment" WHERE "requestId"=NEW."requestId";
  IF FOUND THEN
    SELECT count(*) INTO homes FROM "HoaRequestParticipation" WHERE "requestId"=NEW."requestId" AND "response"='joined';
    ladder_valid := NEW."id"='ladder:'||ladder."id" AND NEW."providerUserId"=ladder."providerUserId" AND NEW."pricingBasis"='per_home' AND NEW."perHomeCents"=ladder."guaranteedPerHomeCents" AND NEW."amountCents"=homes*ladder."guaranteedPerHomeCents" AND NEW."scope"=ladder."scope" AND NEW."currency"='usd';
    IF NEW."status"='accepted' AND NOT ladder_valid THEN RAISE EXCEPTION 'Award must honor the committed ladder'; END IF;
    IF NEW."id"='ladder:'||ladder."id" AND (NOT ladder_valid OR NEW."status"='withdrawn' OR (TG_OP='UPDATE' AND NEW."status"='submitted')) THEN RAISE EXCEPTION 'Committed ladder cannot be revised or withdrawn'; END IF;
  END IF;
  IF NEW."status" IN ('draft', 'submitted', 'withdrawn') THEN
    IF request_state IS DISTINCT FROM 'open_for_bids'
       OR (closes_at IS NOT NULL AND closes_at <= (clock_timestamp() AT TIME ZONE 'UTC')) THEN
      RAISE EXCEPTION 'Bid mutation requires an open bidding window'
        USING ERRCODE = 'P1701', CONSTRAINT = 'ServiceBid_request_open_required';
    END IF;
    IF TG_OP = 'INSERT' AND NEW."status" NOT IN ('draft', 'submitted') THEN
      RAISE EXCEPTION 'A new bid starts as draft or submitted'
        USING ERRCODE = 'P1701', CONSTRAINT = 'ServiceBid_initial_status';
    END IF;
    IF TG_OP = 'UPDATE' AND (OLD."status" NOT IN ('draft', 'submitted', 'withdrawn')
       OR (NEW."status" = 'withdrawn' AND OLD."status" <> 'submitted')) THEN
      RAISE EXCEPTION 'A decided bid cannot be resubmitted'
        USING ERRCODE = 'P1701', CONSTRAINT = 'ServiceBid_decided_immutable';
    END IF;
    PERFORM 1 FROM "Community" WHERE "id" = target_community AND "status" = 'active' FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Bid mutation requires an active community'
        USING ERRCODE = 'P1701', CONSTRAINT = 'ServiceBid_active_community_required';
    END IF;
  ELSE
    -- Manager decisions change status/timestamps only, never the quote terms.
    IF TG_OP <> 'UPDATE' THEN
      RAISE EXCEPTION 'A new bid starts as draft or submitted'
        USING ERRCODE = 'P1701', CONSTRAINT = 'ServiceBid_initial_status';
    END IF;
    IF OLD."status" <> 'submitted' OR
       (to_jsonb(NEW) - ARRAY['status', 'decidedAt', 'updatedAt']) IS DISTINCT FROM
       (to_jsonb(OLD) - ARRAY['status', 'decidedAt', 'updatedAt']) THEN
      RAISE EXCEPTION 'A bid decision cannot rewrite quote terms'
        USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBid_decision_terms_immutable';
    END IF;
    IF (NEW."status" IN ('accepted', 'rejected') AND request_state IS DISTINCT FROM 'awarded')
       OR (NEW."status" = 'expired' AND request_state IS DISTINCT FROM 'cancelled') THEN
      RAISE EXCEPTION 'Bid decision conflicts with the request lifecycle'
        USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBid_request_decision_state';
    END IF;
    -- #122: a rate-card bid is accepted with its frozen card for this exact version.
    rate_card_valid := NEW."pricingBasis" = 'rate_card' AND NEW."perHomeCents" IS NOT NULL AND EXISTS(
      SELECT 1 FROM "ServiceBidRateCard" c WHERE c."bidId" = NEW."id" AND c."bidVersion" = NEW."version");
    IF NEW."status" = 'accepted' AND (
       ((NEW."pricingBasis" <> 'total' OR NEW."perHomeCents" IS NOT NULL) AND NOT ladder_valid AND NOT rate_card_valid) OR
       (NEW."validUntil" IS NOT NULL AND NEW."validUntil" <= (clock_timestamp() AT TIME ZONE 'UTC'))) THEN
      RAISE EXCEPTION 'Accepted quote must remain valid and use a whole job total'
        USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBid_valid_total_required';
    END IF;
    IF NEW."status" <> 'accepted' THEN RETURN NEW; END IF;
  END IF;

  -- Check the provider after acquiring the parent, including an accepted
  -- quote that may have waited behind another transaction. Losing decisions
  -- deliberately remain possible for a provider who was later suspended.
  PERFORM 1 FROM "User" WHERE "id" = NEW."providerUserId" AND "role" = 'provider' FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bid provider identity changed'
      USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBid_active_provider_required';
  END IF;
  -- A claimed, still-valid vendor invitation permits only proposal work by
  -- a pending provider. Award decisions always pass the active-profile gate.
  IF NEW."vendorInvitationId" IS NOT NULL AND NEW."status" IN ('draft','submitted','withdrawn') THEN
    PERFORM bundleen_assert_vendor_bid_grant(NEW."vendorInvitationId", NEW."requestId", NEW."providerUserId");
    RETURN NEW;
  END IF;
  PERFORM 1 FROM "ProviderProfile"
  WHERE "userId" = NEW."providerUserId" AND "accountStatus" = 'active' FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bid provider is not active'
      USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBid_active_provider_required';
  END IF;
  -- Provider identity/profile locks may have waited past quote validity. The
  -- acceptance clock check must follow every awaited provider lock.
  IF NEW."status" = 'accepted' AND NEW."validUntil" IS NOT NULL
     AND NEW."validUntil" <= (clock_timestamp() AT TIME ZONE 'UTC') THEN
    RAISE EXCEPTION 'Accepted quote must remain valid and use a whole job total'
      USING ERRCODE = 'P1702', CONSTRAINT = 'ServiceBid_valid_total_required';
  END IF;
  -- A normal provider mutation can wait on those same locks. Recheck its
  -- bidding deadline here as well, after the wait rather than before it.
  IF NEW."status" IN ('draft', 'submitted', 'withdrawn') AND closes_at IS NOT NULL
     AND closes_at <= (clock_timestamp() AT TIME ZONE 'UTC') THEN
    RAISE EXCEPTION 'Bid mutation requires an open bidding window'
      USING ERRCODE = 'P1701', CONSTRAINT = 'ServiceBid_request_open_required';
  END IF;
  RETURN NEW;
END;
$function$;
