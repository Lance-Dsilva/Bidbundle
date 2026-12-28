-- Keep sandbox identities intact. A live customer/account is a different
-- Stripe object and must never replace or fall back to its sandbox identity.
ALTER TABLE "User" ADD COLUMN "stripeLiveCustomerId" TEXT;
CREATE UNIQUE INDEX "User_stripeLiveCustomerId_key" ON "User"("stripeLiveCustomerId");
ALTER TABLE "ProviderProfile" ADD COLUMN "stripeLiveAccountId" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "stripeLivePayoutStatus" TEXT NOT NULL DEFAULT 'not_connected';
CREATE UNIQUE INDEX "ProviderProfile_stripeLiveAccountId_key" ON "ProviderProfile"("stripeLiveAccountId");
