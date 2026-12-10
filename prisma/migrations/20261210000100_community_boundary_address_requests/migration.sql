-- #143: community boundaries and "request to be added". Additive: one nullable
-- column and one new table.
--
-- Community.boundary holds an admin-imported GeoJSON MultiPolygon. A home
-- inside it that is not on the address list can ask to be added; an admin
-- approves (creating the home) or declines. One request per address per
-- community, keyed by the formatting-tolerant address match key.

ALTER TABLE "Community" ADD COLUMN "boundary" JSONB;

CREATE TABLE "CommunityAddressRequest" (
  "id" TEXT PRIMARY KEY,
  "communityId" TEXT NOT NULL REFERENCES "Community"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "addressKey" TEXT NOT NULL,
  "addressLine1" TEXT NOT NULL,
  "unit" TEXT,
  "locality" TEXT NOT NULL,
  "region" TEXT NOT NULL,
  "postalCode" TEXT NOT NULL,
  "formattedAddress" TEXT NOT NULL,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "email" TEXT,
  "requesterUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "unitId" TEXT REFERENCES "CommunityUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "reviewedByUserId" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CommunityAddressRequest_status" CHECK ("status" IN ('pending', 'approved', 'declined')),
  CONSTRAINT "CommunityAddressRequest_review" CHECK (("status" = 'pending') = ("reviewedAt" IS NULL))
);
CREATE UNIQUE INDEX "CommunityAddressRequest_communityId_addressKey_key" ON "CommunityAddressRequest"("communityId", "addressKey");
CREATE INDEX "CommunityAddressRequest_communityId_status_createdAt_idx" ON "CommunityAddressRequest"("communityId", "status", "createdAt");
