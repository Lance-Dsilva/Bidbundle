import "server-only";
import { db } from "@/lib/server/db";
import { analyticsConfig, captureRequestProductEvent } from "@/lib/server/product-analytics";

/** One submission milestone per provider/request quote, including revisions.
 * submitBid creates the submitted row; revisions replace submittedAt, so only
 * its durable original createdAt may authorize this milestone's consent epoch.
 * Imported historical draft rows may have an earlier creation time: this
 * deliberately suppresses later-consent capture rather than guessing a time.
 * Call after successful business authorization, never with browser ownership. */
export async function captureBidSubmitted(userId: string, requestId: string, bidId: string): Promise<void> {
  if (!analyticsConfig()) return;
  try {
    const bid = await db.serviceBid.findUnique({ where: { id: bidId },
      select: { id: true, requestId: true, providerUserId: true, status: true, createdAt: true } });
    if (!bid || bid.id !== bidId || bid.requestId !== requestId || bid.providerUserId !== userId ||
      bid.status === "draft" || !bid.createdAt) return;
    await captureRequestProductEvent(bid.providerUserId, "bid_submitted", bid.requestId, bid.id, "provider", bid.createdAt);
  } catch { console.warn("[analytics] optional bid context lookup failed"); }
}

/** Award retries retain the original agreement identity, actor and timestamp.
 * Another manager may retry the business action, but cannot authorize analytics
 * on behalf of its original actor. Deleted historical actors are unattributed. */
export async function captureRequestAwarded(userId: string, requestId: string, agreementId: string): Promise<void> {
  if (!analyticsConfig()) return;
  try {
    const agreement = await db.serviceAgreement.findUnique({ where: { id: agreementId },
      select: { id: true, requestId: true, awardedByUserId: true, createdAt: true,
        awardedBy: { select: { id: true, role: true } } } });
    if (!agreement || agreement.id !== agreementId || agreement.requestId !== requestId ||
      !agreement.awardedByUserId || agreement.awardedByUserId !== userId ||
      agreement.awardedBy?.id !== userId || !agreement.createdAt) return;
    const role = agreement.awardedBy.role;
    if (role !== "homeowner" && role !== "hoa_staff" && role !== "admin") return;
    await captureRequestProductEvent(agreement.awardedByUserId, "request_awarded", agreement.requestId,
      agreement.id, role, agreement.createdAt);
  } catch { console.warn("[analytics] optional award context lookup failed"); }
}
