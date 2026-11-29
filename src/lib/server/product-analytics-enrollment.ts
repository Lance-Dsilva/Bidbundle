import "server-only";
import { analyticsConfig, captureProductEvent } from "@/lib/server/product-analytics";

type JoinedEvidence = {
  id: string;
  requestId: string;
  userId: string | null;
  response: string;
  updatedAt: Date;
};

/** Call only with the returned row from a committed nonjoined → joined write.
 * updatedAt is the actual transition time; joinedAt can predate a later rejoin.
 * Each rejoin is a separate milestone, not a new unique resident. */
export async function captureJoinedProductEvent(
  userId: string,
  requestId: string,
  communityId: string,
  row: JoinedEvidence | null | undefined,
): Promise<void> {
  if (!analyticsConfig()) return;
  try {
    if (!row || row.userId !== userId || row.requestId !== requestId || row.response !== "joined" ||
        !(row.updatedAt instanceof Date) || !Number.isFinite(row.updatedAt.getTime())) return;
    await captureProductEvent({
      userId, event: "joined", eventId: `${row.id}:${row.updatedAt.toISOString()}`,
      occurredAt: row.updatedAt, properties: { requestId, communityId, role: "homeowner" },
    });
  } catch { console.warn("[analytics] optional enrollment capture failed"); }
}
