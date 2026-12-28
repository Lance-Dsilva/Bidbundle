import "server-only";

import { db } from "@/lib/server/db";
import { serviceCategoryLabel } from "@/lib/service-categories";
import { sortByClosestToStart, summarizeLaunchCommunity, type LaunchCommunity } from "@/lib/launch-dashboard";

/** Requests that are still heading towards, or already delivering, a live service. */
const LAUNCH_REQUEST_STATUSES = ["collecting_interest", "open_for_bids", "bidding_closed", "awarded", "scheduled", "in_progress"] as const;

export const LAUNCH_DASHBOARD_LIMIT = 200;

/**
 * Admin read model for the launch dashboard (#134). Every figure is a count of
 * persisted requests, joined homes, bids and agreements; nothing is estimated.
 */
export async function getLaunchDashboard(): Promise<{ communities: LaunchCommunity[]; truncated: boolean }> {
  const rows = await db.community.findMany({
    where: { status: "active" },
    orderBy: { createdAt: "asc" },
    take: LAUNCH_DASHBOARD_LIMIT + 1,
    select: {
      id: true,
      name: true,
      type: true,
      hoaProfile: { select: { onboardingStatus: true } },
      hoaRequests: {
        where: { status: { in: [...LAUNCH_REQUEST_STATUSES] } },
        select: {
          id: true,
          status: true,
          category: true,
          minHomes: true,
          serviceTemplateKey: true,
          _count: { select: { participations: { where: { response: "joined" } } } },
          // Awarding one quote marks the others rejected; they still count as received.
          bids: { where: { status: { notIn: ["draft", "withdrawn"] } }, select: { status: true } },
          // Standard services (#122) are joined after the award, as enrollments.
          agreement: { select: { status: true, _count: { select: { templateEnrollments: { where: { status: "active" } } } } } },
        },
      },
    },
  });

  const communities = rows.slice(0, LAUNCH_DASHBOARD_LIMIT).map((row) =>
    summarizeLaunchCommunity({
      id: row.id,
      name: row.name,
      type: row.type,
      onboardingStatus: row.type === "hoa" ? (row.hoaProfile?.onboardingStatus ?? "draft") : null,
      services: row.hoaRequests.map((request) => ({
        requestId: request.id,
        requestStatus: request.status,
        serviceLabel: serviceCategoryLabel(request.category),
        minHomes: request.minHomes,
        joinedHomes: request.serviceTemplateKey ? request.agreement?._count.templateEnrollments ?? 0 : request._count.participations,
        quotesReceived: request.bids.length,
        quoteChosen: request.agreement !== null || request.bids.some((bid) => bid.status === "accepted"),
        serviceActive: request.agreement?.status === "active",
      })),
    }),
  );
  return { communities: sortByClosestToStart(communities), truncated: rows.length > LAUNCH_DASHBOARD_LIMIT };
}
