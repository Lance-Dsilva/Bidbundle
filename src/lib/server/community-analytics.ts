import "server-only";
import { db } from "@/lib/server/db";
import { analyticsConfig } from "@/lib/server/product-analytics";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";

export const COMMUNITY_METRICS = [
  ["invite_opened", "Signed-in invitation opened", true], ["request_viewed", "Request viewed", true],
  ["join_started", "Join started", true], ["card_saved", "Card saved", true],
  ["joined", "Joined", true], ["visit_completed", "Visit completed", true],
  ["payment_succeeded", "Payment succeeded", true], ["payment_failed", "Payment failed", true],
  ["review_submitted", "Review submitted", true], ["rebooked", "Rebooked", false],
  ["tier_unlocked", "Resident notified of lower tier", true],
  ["bid_submitted", "Provider bid submitted", true], ["request_awarded", "Request awarded", true],
] as const;

export async function getCommunityAnalytics(communityId: string, now = new Date()) {
  const community = await db.community.findUnique({ where: { id: communityId }, select: { name: true, _count: { select: { units: true } } } });
  if (!community) return null;
  const enabled = Boolean(analyticsConfig());
  const since = new Date(now.getTime() - 30 * 86400000);
  // Aggregate in PostgreSQL: no user IDs or event properties leave this query.
  // Current consent and exact epoch exclude revoked and pre-regrant history,
  // including already-delivered rows retained for delivery idempotency.
  const rows = enabled ? await db.$queryRaw<Array<{ event: string; events: bigint; people: bigint }>>`
    SELECT e.event, count(*) AS events, count(DISTINCT e."userId") AS people
    FROM "ProductAnalyticsEvent" e JOIN "ProductAnalyticsConsent" c ON c."userId"=e."userId"
    WHERE e.properties->>'communityId'=${communityId}
      AND c.allowed=true AND c.version=${ANALYTICS_CONSENT_VERSION}
      AND c.epoch=e."consentEpoch" AND e."occurredAt">=c."grantedAt"
      AND e."occurredAt">=${since} AND e."occurredAt"<=${now}
    GROUP BY e.event` : [];
  const bids = enabled ? await db.$queryRaw<Array<{ requestId: string; bids: bigint; providers: bigint }>>`
    SELECT e.properties->>'requestId' AS "requestId", count(*) AS bids, count(DISTINCT e."userId") AS providers
    FROM "ProductAnalyticsEvent" e JOIN "ProductAnalyticsConsent" c ON c."userId"=e."userId"
    WHERE e.event='bid_submitted' AND e.properties->>'communityId'=${communityId}
      AND e.properties->>'requestId' IS NOT NULL AND c.allowed=true
      AND c.version=${ANALYTICS_CONSENT_VERSION} AND c.epoch=e."consentEpoch"
      AND e."occurredAt">=c."grantedAt" AND e."occurredAt">=${since} AND e."occurredAt"<=${now}
    GROUP BY e.properties->>'requestId' ORDER BY count(*) DESC, e.properties->>'requestId' LIMIT 100` : [];
  const cohortRows = enabled ? await db.$queryRaw<Array<{ invited:bigint; viewed:bigint; joined:bigint; paid:bigint }>>`
    WITH eligible AS (
      SELECT e."userId",e.event,e."occurredAt",e.properties->>'requestId' AS "requestId"
      FROM "ProductAnalyticsEvent" e JOIN "ProductAnalyticsConsent" c ON c."userId"=e."userId"
      WHERE e.properties->>'communityId'=${communityId} AND e.properties->>'role'='homeowner'
        AND c.allowed=true AND c.version=${ANALYTICS_CONSENT_VERSION} AND c.epoch=e."consentEpoch"
        AND e."occurredAt">=c."grantedAt" AND e."occurredAt">=${since} AND e."occurredAt"<=${now}
    ), invited AS (
      SELECT "userId",min("occurredAt") AS at FROM eligible WHERE event='invite_opened' GROUP BY "userId"
    ), viewed AS (
      SELECT i."userId",e."requestId",min(e."occurredAt") AS at FROM invited i JOIN eligible e ON e."userId"=i."userId"
      WHERE e.event='request_viewed' AND e."requestId" IS NOT NULL AND e."occurredAt">=i.at GROUP BY i."userId",e."requestId"
    ), joined AS (
      SELECT v."userId",v."requestId",min(e."occurredAt") AS at FROM viewed v JOIN eligible e ON e."userId"=v."userId" AND e."requestId"=v."requestId"
      WHERE e.event='joined' AND e."occurredAt">=v.at GROUP BY v."userId",v."requestId"
    ), paid AS (
      SELECT DISTINCT j."userId" FROM joined j JOIN eligible e ON e."userId"=j."userId" AND e."requestId"=j."requestId"
      WHERE e.event='payment_succeeded' AND e."occurredAt">=j.at
    ) SELECT (SELECT count(*) FROM invited) AS invited,(SELECT count(DISTINCT "userId") FROM viewed) AS viewed,
      (SELECT count(DISTINCT "userId") FROM joined) AS joined,(SELECT count(*) FROM paid) AS paid` : [];
  const cohort = cohortRows[0];
  const counts = new Map(rows.map(row => [row.event, row]));
  return { cohort: enabled ? {invited:Number(cohort?.invited??0),viewed:Number(cohort?.viewed??0),joined:Number(cohort?.joined??0),paid:Number(cohort?.paid??0)} : null, bidsByRequest: bids.map(row=>({requestId:row.requestId,bids:Number(row.bids),providers:Number(row.providers)})), name: community.name, rosterHomes: community._count.units, enabled,
    since: since.toISOString(), until: now.toISOString(),
    metrics: COMMUNITY_METRICS.map(([event, label, instrumented]) => ({ event, label,
      available: enabled && instrumented,
      events: enabled && instrumented ? Number(counts.get(event)?.events ?? BigInt(0)) : null,
      people: enabled && instrumented ? Number(counts.get(event)?.people ?? BigInt(0)) : null,
    })) };
}
