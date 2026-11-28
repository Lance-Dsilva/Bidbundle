-- Forward-only repair: vendor sourcing and price ladders each replaced this
-- routine on their independent branches. Fresh sorted installs and upgrades
-- must converge on their union. Preserve every ladder/lifecycle/provider gate,
-- add immutable invitation identity and the narrowly scoped proposal grant.
-- No historical migration, application row, trigger or backfill is rewritten.
CREATE OR REPLACE FUNCTION "bundleen_validate_service_bid_mutation"()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  request_state "HoaRequestStatus";
  closes_at TIMESTAMP(3);
  target_community TEXT;
  ladder "PriceLadderCommitment"%ROWTYPE;
  homes INTEGER;
  ladder_valid BOOLEAN:=false;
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
    IF NEW."status" = 'accepted' AND (
       ((NEW."pricingBasis" <> 'total' OR NEW."perHomeCents" IS NOT NULL) AND NOT ladder_valid) OR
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
$$;
