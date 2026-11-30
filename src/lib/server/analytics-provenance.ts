import "server-only";
import { Prisma } from "@/generated/prisma/client";
/** Aliases e (event) and c (account consent). Every aggregate uses the same
 * current-epoch proof; historical anonymous time is never globally exempted. */
export function currentAnalyticsConsentSql(now: Date) {
  return Prisma.sql`c.allowed=true AND c.version='product-analytics-v1' AND c.epoch=e."consentEpoch" AND (
  (e."originAnonymousEventId" IS NULL AND e."occurredAt">=c."grantedAt") OR
  EXISTS (SELECT 1 FROM "AnonymousAnalyticsEvent" a JOIN "AnonymousAnalyticsConsent" s ON s.id=a."consentId"
   WHERE a.id=e."originAnonymousEventId" AND s.allowed=true AND s."revokedAt" IS NULL
    AND s.version='anonymous-v1' AND s."expiresAt">${now} AND s.epoch=a."consentEpoch"
    AND s."linkedUserId"=e."userId" AND s."linkedAccountEpoch"=c.epoch AND s."linkVersion"='anonymous-link-v1'
    AND s."linkedAt">=c."grantedAt" AND s."linkedAt"<s."expiresAt" AND a."occurredAt">=s."grantedAt" AND a."occurredAt"<=s."linkedAt"
    AND a."occurredAt"=e."occurredAt" AND a.event=e.event
    AND e.properties=jsonb_strip_nulls(jsonb_build_object('communityId',a."communityId",'requestId',a."requestId",'role','homeowner'))))`;
}
