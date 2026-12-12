-- Historical billing records stay sandbox. No existing identity or payment is rewritten.
ALTER TABLE "HoaServiceRequest" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "ServiceAgreement" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "VisitBillingConsent" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "StripeTestCard" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "EnrollmentBillingConsent" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "EnrollmentBillingCard" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "AgreementBillingAuthorization" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "StripeTestPayment" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "StripeTestPaymentAttempt" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "StripeTestEvent" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "StripeTestRefund" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));
ALTER TABLE "StripeTestFinancialObservation" ADD COLUMN "stripeMode" TEXT NOT NULL DEFAULT 'test' CHECK ("stripeMode" IN ('test','live'));

CREATE FUNCTION "enforce_stripe_mode_provenance"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE expected_mode TEXT; parent_mode TEXT; payer TEXT; customer TEXT; provider_account TEXT;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."stripeMode" IS DISTINCT FROM OLD."stripeMode" THEN
    RAISE EXCEPTION 'Stripe mode is immutable' USING ERRCODE='23514';
  END IF;
  CASE TG_TABLE_NAME
    WHEN 'HoaServiceRequest', 'StripeTestEvent' THEN expected_mode := NEW."stripeMode";
    WHEN 'ServiceAgreement' THEN SELECT "stripeMode" INTO expected_mode FROM "HoaServiceRequest" WHERE "id"=NEW."requestId";
    WHEN 'VisitBillingConsent' THEN SELECT "stripeMode" INTO expected_mode FROM "ServiceAgreement" WHERE "id"=NEW."agreementId";
    WHEN 'StripeTestCard' THEN
      SELECT "stripeMode" INTO expected_mode FROM "VisitBillingConsent" WHERE "agreementId"=NEW."agreementId" AND "payerUserId"=NEW."payerUserId" AND "unitId"=NEW."unitId";
      payer := NEW."payerUserId"; customer := NEW."customerId";
    WHEN 'EnrollmentBillingConsent' THEN SELECT "stripeMode" INTO expected_mode FROM "HoaServiceRequest" WHERE "id"=NEW."requestId";
    WHEN 'EnrollmentBillingCard' THEN
      SELECT "stripeMode", "payerUserId" INTO expected_mode, payer FROM "EnrollmentBillingConsent" WHERE "id"=NEW."consentId";
      customer := NEW."customerId";
    WHEN 'AgreementBillingAuthorization' THEN
      SELECT "stripeMode" INTO expected_mode FROM "ServiceAgreement" WHERE "id"=NEW."agreementId";
      SELECT "stripeMode" INTO parent_mode FROM "EnrollmentBillingConsent" WHERE "id"=NEW."enrollmentConsentId";
      IF expected_mode IS DISTINCT FROM parent_mode THEN RAISE EXCEPTION 'Authorization Stripe mode mismatch' USING ERRCODE='23514'; END IF;
    WHEN 'StripeTestPayment' THEN
      SELECT "stripeMode" INTO expected_mode FROM "HoaServiceRequest" WHERE "id"=NEW."requestId";
      SELECT "stripeMode" INTO parent_mode FROM "ServiceAgreement" WHERE "id"=NEW."agreementId";
      IF expected_mode IS DISTINCT FROM parent_mode THEN RAISE EXCEPTION 'Payment Stripe mode mismatch' USING ERRCODE='23514'; END IF;
      payer := NEW."residentUserId"; customer := NEW."customerId";
      SELECT CASE WHEN expected_mode='live' THEN "stripeLiveAccountId" ELSE "stripeTestAccountId" END INTO provider_account FROM "ProviderProfile" WHERE "userId"=NEW."providerUserId";
      IF TG_OP='INSERT' AND NEW."providerAccountId" IS DISTINCT FROM provider_account THEN RAISE EXCEPTION 'Provider Stripe identity mismatch' USING ERRCODE='23514'; END IF;
    WHEN 'StripeTestPaymentAttempt', 'StripeTestRefund', 'StripeTestFinancialObservation' THEN
      SELECT "stripeMode" INTO expected_mode FROM "StripeTestPayment" WHERE "visitId"=NEW."visitId";
      IF TG_TABLE_NAME='StripeTestFinancialObservation' THEN
        SELECT "stripeMode" INTO parent_mode FROM "StripeTestEvent" WHERE "id"=NEW."eventId";
        IF expected_mode IS DISTINCT FROM parent_mode THEN RAISE EXCEPTION 'Event Stripe mode mismatch' USING ERRCODE='23514'; END IF;
      END IF;
      IF TG_TABLE_NAME='StripeTestPaymentAttempt' THEN
        SELECT "customerId" INTO customer FROM "StripeTestPayment" WHERE "visitId"=NEW."visitId";
        IF NEW."customerId" IS DISTINCT FROM customer THEN RAISE EXCEPTION 'Recovery Stripe identity mismatch' USING ERRCODE='23514'; END IF;
        customer := NULL;
      END IF;
  END CASE;
  IF expected_mode IS NULL THEN RAISE EXCEPTION 'Stripe provenance parent missing' USING ERRCODE='23514'; END IF;
  IF TG_OP='INSERT' THEN NEW."stripeMode" := expected_mode;
  ELSIF NEW."stripeMode" IS DISTINCT FROM expected_mode THEN RAISE EXCEPTION 'Stripe parent mode mismatch' USING ERRCODE='23514'; END IF;
  IF TG_OP='INSERT' AND payer IS NOT NULL AND customer IS DISTINCT FROM (
    SELECT CASE WHEN expected_mode='live' THEN "stripeLiveCustomerId" ELSE "stripeTestCustomerId" END FROM "User" WHERE "id"=payer
  ) THEN RAISE EXCEPTION 'Customer Stripe identity mismatch' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "000_HoaServiceRequest_stripe_provenance" BEFORE INSERT OR UPDATE ON "HoaServiceRequest" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_ServiceAgreement_stripe_provenance" BEFORE INSERT OR UPDATE ON "ServiceAgreement" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_VisitBillingConsent_stripe_provenance" BEFORE INSERT OR UPDATE ON "VisitBillingConsent" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_StripeTestCard_stripe_provenance" BEFORE INSERT OR UPDATE ON "StripeTestCard" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_EnrollmentBillingConsent_stripe_provenance" BEFORE INSERT OR UPDATE ON "EnrollmentBillingConsent" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_EnrollmentBillingCard_stripe_provenance" BEFORE INSERT OR UPDATE ON "EnrollmentBillingCard" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_AgreementBillingAuthorization_stripe_provenance" BEFORE INSERT OR UPDATE ON "AgreementBillingAuthorization" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_StripeTestPayment_stripe_provenance" BEFORE INSERT OR UPDATE ON "StripeTestPayment" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_StripeTestPaymentAttempt_stripe_provenance" BEFORE INSERT OR UPDATE ON "StripeTestPaymentAttempt" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_StripeTestEvent_stripe_provenance" BEFORE INSERT OR UPDATE ON "StripeTestEvent" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_StripeTestRefund_stripe_provenance" BEFORE INSERT OR UPDATE ON "StripeTestRefund" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();
CREATE TRIGGER "000_StripeTestFinancialObservation_stripe_provenance" BEFORE INSERT OR UPDATE ON "StripeTestFinancialObservation" FOR EACH ROW EXECUTE FUNCTION "enforce_stripe_mode_provenance"();

CREATE OR REPLACE FUNCTION bundleen_validate_enrollment_join() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE r "HoaServiceRequest"%ROWTYPE; e "EnrollmentBillingConsent"%ROWTYPE; card "EnrollmentBillingCard"%ROWTYPE; m "CommunityMembership"%ROWTYPE; customer TEXT;
BEGIN
 IF TG_OP='UPDATE' AND (NEW."requestId" IS DISTINCT FROM OLD."requestId" OR NEW."unitId" IS DISTINCT FROM OLD."unitId") AND EXISTS(SELECT 1 FROM "HoaServiceRequest" WHERE "id"=OLD."requestId" AND "stripeTestEnrollmentRequired") THEN RAISE EXCEPTION 'Protected enrollment identity is immutable'; END IF;
 SELECT * INTO r FROM "HoaServiceRequest" WHERE "id"=COALESCE(NEW."requestId",OLD."requestId") FOR UPDATE;
 IF NOT r."stripeTestEnrollmentRequired" THEN IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END IF;
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Decline enrolled participation instead of deleting its audit'; END IF;
 IF TG_OP='UPDATE' AND OLD."response"::text='joined' AND NEW."response"::text='joined' AND NEW."enrollmentConsentId" IS DISTINCT FROM OLD."enrollmentConsentId" THEN
  RAISE EXCEPTION 'Withdraw before replacing enrollment authorization';
 END IF;
 IF NEW."response"::text<>'joined' THEN
  IF EXISTS(SELECT 1 FROM "ServiceAgreement" WHERE "requestId"=r."id") THEN RAISE EXCEPTION 'Awarded authorization cannot be revoked'; END IF;
  UPDATE "EnrollmentBillingConsent" SET "revokedAt"=clock_timestamp() WHERE "requestId"=r."id" AND "unitId"=NEW."unitId" AND "revokedAt" IS NULL;
  NEW."enrollmentConsentId":=NULL;
  RETURN NEW;
 END IF;
 SELECT * INTO e FROM "EnrollmentBillingConsent" WHERE "id"=NEW."enrollmentConsentId" FOR SHARE;
 SELECT * INTO card FROM "EnrollmentBillingCard" WHERE "consentId"=e."id" FOR SHARE;
 SELECT CASE WHEN r."stripeMode"='live' THEN "stripeLiveCustomerId" ELSE "stripeTestCustomerId" END INTO customer FROM "User" WHERE "id"=NEW."userId" FOR SHARE;
 SELECT * INTO m FROM "CommunityMembership" WHERE "id"=e."membershipId" FOR SHARE;
 IF NOT COALESCE(r."status"::text='collecting_interest' AND r."participantsLockedAt" IS NULL AND (r."enrollmentClosesAt" IS NULL OR r."enrollmentClosesAt">clock_timestamp()) AND e."requestId"=r."id" AND e."payerUserId"=NEW."userId" AND e."unitId"=NEW."unitId" AND e."revokedAt" IS NULL
  AND m."userId"=NEW."userId" AND m."unitId"=NEW."unitId" AND m."communityId"=r."communityId" AND m."status"::text='active'
  AND card."customerId"=customer AND card."verifiedAt">=e."acceptedAt"
  AND NEW."maximumPriceCents"<=e."maximumCents"
  AND EXISTS(SELECT 1 FROM "PriceLadderCommitment" c WHERE c."id"=e."commitmentId" AND c."requestId"=r."id" AND c."providerUserId"=e."providerUserId" AND c."acceptedAt" IS NOT NULL AND c."guaranteedPerHomeCents"<=e."maximumCents"),false)
 THEN RAISE EXCEPTION 'Verified enrollment card and current capped consent required' USING ERRCODE='P1744'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION bundleen_award_enrollment_authorizations() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE r "HoaServiceRequest"%ROWTYPE; p RECORD; e "EnrollmentBillingConsent"%ROWTYPE; card "EnrollmentBillingCard"%ROWTYPE; homes INTEGER:=0;
BEGIN
 SELECT * INTO r FROM "HoaServiceRequest" WHERE "id"=NEW."requestId" FOR UPDATE;
 IF NOT r."stripeTestEnrollmentRequired" THEN RETURN NEW; END IF;
 IF r."stripeMode"='live' THEN
  PERFORM 1 FROM "ProviderProfile" pp JOIN "User" u ON u.id=pp."userId" WHERE pp."userId"=NEW."providerUserId" AND u.role::text='provider' AND pp."accountStatus"::text='active' AND pp."stripeLiveAccountId" IS NOT NULL AND pp."stripeLivePayoutStatus"='active' FOR SHARE OF pp,u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Verified payout account changed or is not active' USING ERRCODE='P1743'; END IF;
 ELSE
  PERFORM bundleen_assert_stripe_test_award_payouts(NEW."providerUserId", (SELECT "stripeTestAccountId" FROM "ProviderProfile" WHERE "userId"=NEW."providerUserId"));
 END IF;
 IF NEW."pricingBasis"::text<>'per_home' OR NEW."perHomeCents" IS NULL OR NEW."currency"<>'usd' THEN RAISE EXCEPTION 'Capped enrollment requires committed per-home award'; END IF;
 FOR p IN SELECT * FROM "HoaRequestParticipation" WHERE "requestId"=r."id" AND "response"::text='joined' ORDER BY "id" FOR SHARE LOOP
  SELECT * INTO e FROM "EnrollmentBillingConsent" WHERE "id"=p."enrollmentConsentId" FOR SHARE;
  SELECT * INTO card FROM "EnrollmentBillingCard" WHERE "consentId"=e."id" FOR SHARE;
  PERFORM 1 FROM "User" WHERE "id"=e."payerUserId" FOR SHARE;
  PERFORM 1 FROM "CommunityMembership" WHERE "id"=e."membershipId" FOR SHARE;
  IF NOT COALESCE(e."requestId"=r."id" AND e."payerUserId"=p."userId" AND e."unitId"=p."unitId" AND e."providerUserId"=NEW."providerUserId"
   AND e."revokedAt" IS NULL AND card."consentId"=e."id" AND EXISTS(SELECT 1 FROM "User" WHERE "id"=e."payerUserId" AND (CASE WHEN r."stripeMode"='live' THEN "stripeLiveCustomerId" ELSE "stripeTestCustomerId" END)=card."customerId") AND NEW."perHomeCents"<=e."maximumCents" AND NEW."perHomeCents"<=p."maximumPriceCents"
   AND EXISTS(SELECT 1 FROM "CommunityMembership" m WHERE m."id"=e."membershipId" AND m."status"::text='active' AND m."userId"=e."payerUserId" AND m."unitId"=e."unitId"),false)
  THEN RAISE EXCEPTION 'Every household needs valid capped enrollment authorization' USING ERRCODE='P1744'; END IF;
  homes:=homes+1;
  INSERT INTO "AgreementBillingAuthorization"("id","agreementId","enrollmentConsentId","payerUserId","unitId","authorizedTotalCents")
   VALUES(NEW."id"||':'||e."id",NEW."id",e."id",e."payerUserId",e."unitId",NEW."perHomeCents");
 END LOOP;
 IF homes<>NEW."lockedHomeCount" OR homes<COALESCE(r."minHomes",1) OR homes::bigint*NEW."perHomeCents"<>NEW."amountCents" THEN RAISE EXCEPTION 'Award household totals do not match consent'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION bundleen_enrollment_card_insert() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE e "EnrollmentBillingConsent"%ROWTYPE;
BEGIN
 SELECT * INTO e FROM "EnrollmentBillingConsent" WHERE "id"=NEW."consentId";
 PERFORM 1 FROM "HoaServiceRequest" WHERE "id"=e."requestId" FOR UPDATE;
 PERFORM 1 FROM "User" WHERE "id"=e."payerUserId" FOR SHARE;
 SELECT * INTO e FROM "EnrollmentBillingConsent" WHERE "id"=NEW."consentId" FOR SHARE;
 IF e."revokedAt" IS NOT NULL OR NOT EXISTS(SELECT 1 FROM "User" WHERE "id"=e."payerUserId" AND (CASE WHEN e."stripeMode"='live' THEN "stripeLiveCustomerId" ELSE "stripeTestCustomerId" END)=NEW."customerId") THEN RAISE EXCEPTION 'Enrollment card customer changed'; END IF;
 NEW."verifiedAt":=clock_timestamp(); RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION hoa_payment_accrue() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE h bigint; s bigint; r integer; seq integer;
BEGIN
 IF NEW."stripeMode"='live' THEN RETURN NEW; END IF;
 IF NEW."status" NOT IN ('succeeded','partially_refunded','refunded') OR NEW."hoaRevenueShareBps" IS NULL OR NEW."reconciliationHoldReason" IS NOT NULL THEN RETURN NEW; END IF;
 SELECT coalesce(sum("amountCents"),0),coalesce(sum("savingsCents"),0),coalesce(max("sequence"),0)+1 INTO h,s,seq FROM "HoaShareEntry" WHERE "paymentVisitId"=NEW."visitId";
 r:=greatest(NEW."amountRefundedCents",NEW."observedChargeRefundedCents");
 h:=NEW."hoaShareCents"-(NEW."hoaShareCents"::bigint*r/NEW."amountCents")-h;
 s:=NEW."residentSavingsCents"-(NEW."residentSavingsCents"::bigint*r/NEW."amountCents")-s;
 IF h<>0 OR s<>0 THEN INSERT INTO "HoaShareEntry" (id,"communityId","paymentVisitId",sequence,kind,"amountCents","savingsCents","refundedCents","createdAt") VALUES(NEW."visitId"||':'||seq,NEW."communityId",NEW."visitId",seq,CASE WHEN seq=1 THEN 'earned' ELSE 'refund_adjustment' END,h,s,r,clock_timestamp()); END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION hoa_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p "StripeTestPayment"; r integer; old_h bigint; old_s bigint; seq integer;
BEGIN
 IF EXISTS(SELECT 1 FROM "StripeTestPayment" WHERE "visitId"=NEW."paymentVisitId" AND "stripeMode"='live') THEN RAISE EXCEPTION 'Live payments cannot enter the legacy HOA ledger'; END IF;
 SELECT * INTO p FROM "StripeTestPayment" WHERE "visitId"=NEW."paymentVisitId" FOR UPDATE;
 PERFORM 1 FROM "Community" WHERE "id"=p."communityId" FOR UPDATE;
 IF p."communityId" IS DISTINCT FROM NEW."communityId" OR p."status" NOT IN ('succeeded','partially_refunded','refunded') OR NOT EXISTS(SELECT 1 FROM "ServiceVisit" WHERE "id"=p."visitId" AND "status"='completed' AND "completedAt" IS NOT NULL AND "redoOfVisitId" IS NULL) THEN RAISE EXCEPTION 'No completed paid HOA revenue'; END IF;
 r:=greatest(p."amountRefundedCents",p."observedChargeRefundedCents");
 SELECT coalesce(sum("amountCents"),0),coalesce(sum("savingsCents"),0),coalesce(max("sequence"),0)+1 INTO old_h,old_s,seq FROM "HoaShareEntry" WHERE "paymentVisitId"=p."visitId";
 IF NEW."kind"<>(CASE WHEN seq=1 THEN 'earned' ELSE 'refund_adjustment' END) OR NEW."sequence"<>seq OR NEW."refundedCents"<>r OR NEW."amountCents"<>p."hoaShareCents"-(p."hoaShareCents"::bigint*r/p."amountCents")-old_h OR NEW."savingsCents"<>p."residentSavingsCents"-(p."residentSavingsCents"::bigint*r/p."amountCents")-old_s OR (NEW."amountCents"=0 AND NEW."savingsCents"=0) THEN RAISE EXCEPTION 'HOA earned ledger mismatch'; END IF;
 NEW."createdAt":=clock_timestamp(); RETURN NEW;
END $$;

CREATE FUNCTION bundleen_assert_stripe_mode_award_payouts(provider_id TEXT, verified_account_id TEXT, mode TEXT)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF mode='test' THEN PERFORM bundleen_assert_stripe_test_award_payouts(provider_id,verified_account_id); RETURN; END IF;
 IF mode IS DISTINCT FROM 'live' THEN RAISE EXCEPTION 'Invalid payment mode'; END IF;
 PERFORM 1 FROM "ProviderProfile" p JOIN "User" u ON u.id=p."userId" WHERE p."userId"=provider_id AND u.role::text='provider' AND p."accountStatus"::text='active' AND p."stripeLiveAccountId"=verified_account_id AND p."stripeLivePayoutStatus"='active' FOR SHARE OF p,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Verified payout account changed or is not active' USING ERRCODE='P1743'; END IF;
END $$;
