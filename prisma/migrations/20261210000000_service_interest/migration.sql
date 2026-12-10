-- #127: "I'm interested" in coming-soon services. Additive: one new table and
-- one index on CommunityUnit for matching a visitor's address by postal code.
--
-- A row belongs to a signed-in account (userId) or to a visitor (email,
-- addressLine1, postalCode). Each account and each email holds at most one
-- interest per service. notifiedAt is set once the launch notice is queued.

CREATE TABLE "ServiceInterest" (
  "id" TEXT PRIMARY KEY,
  "serviceKey" TEXT NOT NULL,
  "communityId" TEXT REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "unitId" TEXT REFERENCES "CommunityUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "userId" TEXT REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "email" TEXT,
  "addressLine1" TEXT,
  "postalCode" TEXT,
  "notifiedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceInterest_owner" CHECK (
    "userId" IS NOT NULL OR ("email" IS NOT NULL AND "addressLine1" IS NOT NULL AND "postalCode" IS NOT NULL))
);
CREATE UNIQUE INDEX "ServiceInterest_serviceKey_userId_key" ON "ServiceInterest"("serviceKey", "userId");
CREATE UNIQUE INDEX "ServiceInterest_serviceKey_email_key" ON "ServiceInterest"("serviceKey", "email");
CREATE INDEX "ServiceInterest_serviceKey_communityId_createdAt_idx" ON "ServiceInterest"("serviceKey", "communityId", "createdAt");

CREATE INDEX "CommunityUnit_postalCode_idx" ON "CommunityUnit"("postalCode");
