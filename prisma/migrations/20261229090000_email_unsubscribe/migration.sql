-- The secret part of a resident's unsubscribe link (#139). Additive: existing
-- and new profiles each get their own random value from the database.
ALTER TABLE "HomeownerProfile" ADD COLUMN "emailUnsubscribeToken" TEXT NOT NULL DEFAULT gen_random_uuid()::text;
CREATE UNIQUE INDEX "HomeownerProfile_emailUnsubscribeToken_key" ON "HomeownerProfile"("emailUnsubscribeToken");
