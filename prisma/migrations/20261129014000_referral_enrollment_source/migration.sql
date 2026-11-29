ALTER TABLE "SharedEnrollmentFlow" ADD COLUMN "referralCode" TEXT REFERENCES "NeighborReferralLink"(code) ON DELETE RESTRICT;
CREATE FUNCTION referral_enrollment_source_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW."referralCode" IS DISTINCT FROM OLD."referralCode" THEN RAISE EXCEPTION 'Referral attribution source is immutable'; END IF;
 IF NEW."referralCode" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "NeighborReferralLink" l WHERE l.code=NEW."referralCode" AND l."requestId"=NEW."requestId") THEN RAISE EXCEPTION 'Referral does not belong to enrollment request'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER referral_enrollment_source_guard BEFORE INSERT OR UPDATE ON "SharedEnrollmentFlow" FOR EACH ROW EXECUTE FUNCTION referral_enrollment_source_guard();
