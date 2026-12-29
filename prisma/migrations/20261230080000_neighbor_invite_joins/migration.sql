-- Homes that joined a service from a neighbor's invite link (#120).
-- Counts only: the inviter never sees which home joined.
CREATE TABLE "NeighborInviteJoin" (
  "requestId" TEXT NOT NULL REFERENCES "HoaServiceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "joinedUnitId" TEXT NOT NULL REFERENCES "CommunityUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "linkCode" TEXT NOT NULL REFERENCES "NeighborReferralLink"("code") ON DELETE CASCADE ON UPDATE CASCADE,
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("requestId", "joinedUnitId")
);
CREATE INDEX "NeighborInviteJoin_linkCode_idx" ON "NeighborInviteJoin"("linkCode");

-- A standard service takes homes after the award (#122), so its residents invite then.
CREATE OR REPLACE FUNCTION guard_neighbor_referral_link() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP IN ('DELETE','TRUNCATE') THEN RAISE EXCEPTION 'Referral history cannot be deleted'; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW IS DISTINCT FROM OLD THEN RAISE EXCEPTION 'Referral identity is immutable'; END IF;
  RETURN NEW;
 END IF;
 IF NOT EXISTS (SELECT 1 FROM "HoaServiceRequest" r JOIN "Community" c ON c."id"=r."communityId"
    JOIN "RequestPublicShare" s ON s."requestId"=r."id" JOIN "CommunityPublicShare" cs ON cs."communityId"=c."id"
    WHERE r."id"=NEW."requestId" AND r."communityId"=NEW."communityId" AND r."kind"='optional_group'
      AND s."enabled" AND c."type"='hoa' AND c."status"='active'
      AND ((r."status"='collecting_interest' AND r."participantsLockedAt" IS NULL AND (r."enrollmentClosesAt" IS NULL OR r."enrollmentClosesAt">CURRENT_TIMESTAMP))
        OR (r."serviceTemplateKey" IS NOT NULL AND r."status" IN ('awarded','scheduled','in_progress')
          AND EXISTS (SELECT 1 FROM "ServiceAgreement" a WHERE a."requestId"=r."id" AND a."status"='active')))) THEN
  RAISE EXCEPTION 'Referral requires an open shared request';
 END IF;
 PERFORM 1 FROM "CommunityMembership" m JOIN "User" u ON u."id"=m."userId" JOIN "CommunityUnit" h ON h."id"=m."unitId"
 WHERE m."communityId"=NEW."communityId" AND m."userId"=NEW."referrerUserId" AND m."unitId"=NEW."referrerUnitId"
   AND m."status"='active' AND u."role"='homeowner' AND u."isVerified" AND h."occupancyStatus"='occupied' FOR SHARE OF m,u,h;
 IF NOT FOUND THEN RAISE EXCEPTION 'Referral requires a verified current home'; END IF;
 RETURN NEW;
END; $$;
