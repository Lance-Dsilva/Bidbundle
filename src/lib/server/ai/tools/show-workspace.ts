import "server-only";

import { z } from "zod";
import { aiRecordId, requestFilter, resolveAiNavigation, type AiNavigationAction } from "@/lib/ai-navigation";
import { listManagedHoaCommunities } from "@/lib/server/amenity-auth";
import { listHomeownerBids } from "@/lib/server/marketplace-reads";
import { requireProvider, resolveCommunityAccess } from "@/lib/server/ai/scope";
import { AiToolError } from "@/lib/server/ai/errors";
import { getHoaOverview } from "./hoa-overview";
import { getAdminOperationsSummary } from "./admin-summary";
import { getRequestBids } from "./request-bids";
import { getServiceRequests } from "./service-requests";
import { getServiceSchedule } from "./service-schedule";
import { getProviderHoaWorkspace } from "@/lib/server/hoa-market";
import type { ToolDefinition, ToolResult } from "./types";

const views = ["hoa-overview", "hoa-requests", "hoa-bids", "hoa-schedule", "provider-bids", "provider-feed", "provider-schedule", "homeowner-bids", "admin-overview"] as const;
const inputSchema = z.object({
  view: z.enum(views),
  communityId: aiRecordId.optional(),
  requestId: aiRecordId.optional(),
  status: requestFilter.optional(),
}).strict();

function guidedResult(result: ToolResult<unknown>, action: AiNavigationAction): ToolResult<unknown> {
  const destination = resolveAiNavigation(action);
  if (!destination) throw new AiToolError("This record cannot be shown in the dashboard.", 400);
  return {
    data: result.data,
    sources: result.sources.map((source) => ({ ...source, href: `${destination.href}#${destination.target}` })),
    action,
  };
}

export const showWorkspace: ToolDefinition<z.infer<typeof inputSchema>> = {
  name: "show_workspace",
  description: "Look up actual permitted data and guide the user to that view. Use for requests to see, open, or compare data. For HOA open requests use hoa-requests with status open. HOA bids requires a request previously returned by tools or selected in the dashboard. Omit IDs to use the current context. If ambiguous, ask the user which record. This tool cannot submit or modify anything.",
  parameters: {
    type: "object",
    properties: {
      view: { type: "string", enum: views },
      communityId: { type: "string" },
      requestId: { type: "string" },
      status: { type: "string", enum: requestFilter.options },
    },
    required: ["view"],
    additionalProperties: false,
  },
  inputSchema,
  async run(scope, { view, status, communityId, requestId }) {
    if (status && view !== "hoa-requests") throw new AiToolError("The status filter applies only to the request list.", 400);
    if (requestId && view !== "hoa-bids") throw new AiToolError("A request selection applies only to HOA bid comparisons.", 400);
    switch (view) {
      case "admin-overview":
        return { ...await getAdminOperationsSummary.run(scope, {}), action: { view } };
      case "provider-bids":
      case "provider-feed": {
        requireProvider(scope, "show_workspace");
        const workspace = await getProviderHoaWorkspace(scope.userId);
        if (view === "provider-feed") return {
          data: { opportunities: workspace.feed.slice(0, 20).map(({ title, category, communityName, biddingClosesAt }) =>
            ({ title, category, communityName, biddingClosesAt })), total: workspace.feed.length },
          sources: [{ type: "data", label: "Available work", href: "/app/provider/job-feed" }],
          action: { view },
        };
        return {
          data: { bids: workspace.bids.slice(0, 20).map(({ requestId, amountCents, pricingBasis, currency, status }) =>
            ({ requestId, amountCents, pricingBasis, currency, status })), total: workspace.bids.length },
          sources: [{ type: "data", label: "Your bids", href: "/app/provider/bids" }],
          action: { view },
        };
      }
      case "provider-schedule":
        if (scope.role !== "provider") throw new AiToolError("A provider account is required.", 403);
        return { ...await getServiceSchedule.run(scope, { limit: 10 }), action: { view } };
      case "homeowner-bids": {
        if (scope.role !== "homeowner") throw new AiToolError("A homeowner account is required.", 403);
        const rows = await listHomeownerBids(scope.userId);
        return {
          data: { bids: rows.slice(0, 20).map(({ requestTitle, providerName, amountCents, currency, pricingBasis, status }) =>
            ({ requestTitle, providerName, amountCents, currency, pricingBasis, status })), total: rows.length },
          sources: [{ type: "data", label: "Your quotes", href: "/app/homeowner/bids" }],
          action: { view },
        };
      }
    }
    if (!["hoa_staff", "homeowner"].includes(scope.role)) throw new AiToolError("An active HOA staff assignment is required.", 403);
    communityId ??= scope.context?.communityId;
    if (!communityId) {
      const choices = await listManagedHoaCommunities(scope.userId);
      if (choices.length !== 1) return { data: { chooseCommunity: choices.map(({ id, name }) => ({ id, name })) }, sources: [] };
      communityId = choices[0].id;
    }
    const access = await resolveCommunityAccess(scope, communityId);
    if (!access.isManagerOrAdmin) throw new AiToolError("You do not manage that HOA.", 403);
    switch (view) {
      case "hoa-overview":
        return guidedResult(await getHoaOverview.run(scope, { communityId }), { view, communityId });
      case "hoa-requests":
        return guidedResult(await getServiceRequests.run(scope, { communityId, status, limit: 20 }), { view, communityId, status });
      case "hoa-schedule":
        return guidedResult(await getServiceSchedule.run(scope, { communityId, limit: 10 }), { view, communityId });
      case "hoa-bids": {
        requestId ??= scope.context?.requestId;
        if (!requestId) {
          const choices = await getServiceRequests.run(scope, { communityId, limit: 20 });
          return { data: { chooseRequest: choices.data }, sources: choices.sources };
        }
        const result = await getRequestBids.run(scope, { requestId, communityId });
        return guidedResult(result, { view, communityId, requestId });
      }
    }
  },
};
