import "server-only";

import { z } from "zod";

import { db } from "@/lib/server/db";
import { getProviderHoaWorkspace } from "@/lib/server/hoa-market";
import { requireProvider } from "@/lib/server/ai/scope";
import type { ToolDefinition } from "@/lib/server/ai/tools/types";

const inputSchema = z.object({}).strict();
type Input = z.infer<typeof inputSchema>;

export const getProviderPipeline: ToolDefinition<Input> = {
  name: "get_provider_pipeline",
  description:
    "Provider-only. The caller's own recent bids, active agreements, upcoming visits, review average, and open requests they are eligible to bid on. Always scoped to the signed-in provider; takes no arguments.",
  parameters: { type: "object", properties: {}, additionalProperties: false },
  inputSchema,
  async run(scope) {
    requireProvider(scope, "get_provider_pipeline");
    const providerUserId = scope.userId;

    const [bids, workspace, reviewSummary] = await Promise.all([
      db.serviceBid.findMany({
        where: { providerUserId },
        orderBy: { submittedAt: "desc" },
        take: 10,
        select: {
          id: true,
          status: true,
          amountCents: true,
          submittedAt: true,
          request: { select: { title: true, communityId: true, community: { select: { name: true } } } },
        },
      }),
      getProviderHoaWorkspace(providerUserId),
      db.review.aggregate({
        where: { providerUserId, status: "published" },
        _avg: { rating: true },
        _count: { _all: true },
      }),
    ]);

    const today = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
    const visits = Object.values(workspace.occurrencesByAgreement)
      .flatMap((occurrences) => occurrences.flatMap((occurrence) =>
        occurrence.visits.map((visit) => ({ ...visit, serviceDate: occurrence.serviceDate }))))
      .filter((visit) => visit.serviceDate >= today && ["unscheduled", "scheduled", "en_route", "in_progress"].includes(visit.status))
      .sort((a, b) => a.serviceDate.localeCompare(b.serviceDate))
      .slice(0, 10);

    return {
      data: {
        recentBids: bids.map((bid) => ({
          id: bid.id,
          requestTitle: bid.request.title,
          communityName: bid.request.community.name,
          status: bid.status,
          amountCents: bid.amountCents,
          submittedAt: bid.submittedAt.toISOString(),
        })),
        activeAgreements: workspace.agreements.filter((agreement) => agreement.status === "active").slice(0, 10).map((agreement) => ({
          id: agreement.id,
          communityName: agreement.communityName,
          amountCents: agreement.amountCents,
          startDate: agreement.startDate,
          endDate: agreement.endDate,
        })),
        upcomingVisits: visits.map((visit) => ({
          id: visit.id,
          stopLabel: visit.stopLabel,
          serviceDate: visit.serviceDate,
          scheduledDate: visit.scheduledDate,
          windowStart: visit.windowStart,
          windowEnd: visit.windowEnd,
          status: visit.status,
        })),
        reviews: {
          averageRating: reviewSummary._avg.rating,
          count: reviewSummary._count._all,
        },
        eligibleOpenRequests: workspace.feed.filter((request) => !request.myBid).slice(0, 5).map((request) => ({
          id: request.requestId,
          title: request.title,
          category: request.category,
          communityName: request.communityName,
          biddingClosesAt: request.biddingClosesAt,
        })),
      },
      sources: [
        { type: "data", label: "Your bids", href: "/app/provider/bids" },
        { type: "data", label: "Your schedule", href: "/app/provider/schedule" },
        { type: "data", label: "Job feed", href: "/app/provider/job-feed" },
      ],
    };
  },
};
