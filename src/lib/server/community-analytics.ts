import "server-only";
import { db } from "@/lib/server/db";
import { analyticsConfig } from "@/lib/server/product-analytics";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";

export const COMMUNITY_METRICS = [
  ["invite_opened", "Invitation opened", false], ["request_viewed", "Request viewed", true],
  ["join_started", "Join started", true], ["card_saved", "Card saved", true],
  ["joined", "Joined", true], ["visit_completed", "Visit completed", true],
  ["payment_succeeded", "Payment succeeded", true], ["payment_failed", "Payment failed", true],
  ["review_submitted", "Review submitted", true], ["rebooked", "Rebooked", false],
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
  const counts = new Map(rows.map(row => [row.event, row]));
  return { bidsByRequest: bids.map(row=>({requestId:row.requestId,bids:Number(row.bids),providers:Number(row.providers)})), name: community.name, rosterHomes: community._count.units, enabled,
    since: since.toISOString(), until: now.toISOString(),
    metrics: COMMUNITY_METRICS.map(([event, label, instrumented]) => ({ event, label,
      available: enabled && instrumented,
      events: enabled && instrumented ? Number(counts.get(event)?.events ?? BigInt(0)) : null,
      people: enabled && instrumented ? Number(counts.get(event)?.people ?? BigInt(0)) : null,
    })) };
}
