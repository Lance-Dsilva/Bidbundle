import { z } from "zod";

export const aiRecordId = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
export const requestStatuses = ["draft", "collecting_interest", "open_for_bids", "bidding_closed", "awarded", "scheduled", "in_progress", "completed", "cancelled", "failed"] as const;
export const requestFilter = z.enum(["open", ...requestStatuses]);
export type RequestFilter = z.infer<typeof requestFilter>;

export function matchesRequestFilter(status: string, filter?: RequestFilter) {
  if (filter === "open") return status === "open_for_bids" || status === "collecting_interest";
  return !filter || status === filter;
}

export const requestDraft = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
}).strict();
export type RequestDraft = z.infer<typeof requestDraft>;
export const requestDraftEvent = "bundleen:review-request-draft";

const actionSchema = z.discriminatedUnion("view", [
  z.object({ view: z.literal("hoa-draft"), communityId: aiRecordId, draft: requestDraft }).strict(),
  z.object({ view: z.literal("hoa-requests"), communityId: aiRecordId, status: requestFilter.optional() }).strict(),
  z.object({ view: z.literal("hoa-bids"), communityId: aiRecordId, requestId: aiRecordId }).strict(),
  z.object({ view: z.literal("hoa-schedule"), communityId: aiRecordId }).strict(),
  z.object({ view: z.literal("hoa-overview"), communityId: aiRecordId }).strict(),
  z.object({ view: z.literal("homeowner-bids") }).strict(),
  z.object({ view: z.literal("provider-feed") }).strict(),
  z.object({ view: z.literal("provider-bids") }).strict(),
  z.object({ view: z.literal("provider-schedule") }).strict(),
  z.object({ view: z.literal("admin-overview") }).strict(),
]);

export type AiNavigationAction = z.infer<typeof actionSchema>;

export function resolveAiNavigation(value: unknown): { href: string; target: string; draft?: RequestDraft } | null {
  const parsed = actionSchema.safeParse(value);
  if (!parsed.success) return null;
  const action = parsed.data;
  if ("communityId" in action) {
    const query = new URLSearchParams({ community: action.communityId });
    let target = `ai-${action.view}-${action.communityId}`;
    if (action.view === "hoa-requests") {
      if (action.status) query.set("status", action.status);
      target += `-${action.status ?? "all"}`;
    }
    if (action.view === "hoa-bids") {
      query.set("request", action.requestId);
      target += `-${action.requestId}`;
    }
    return { href: `/app/hoa/dashboard?${query}`, target, ...(action.view === "hoa-draft" ? { draft: action.draft } : {}) };
  }
  const paths = {
    "provider-feed": "/app/provider/job-feed",
    "provider-schedule": "/app/provider/schedule",
    "provider-bids": "/app/provider/bids",
    "homeowner-bids": "/app/homeowner/bids",
    "admin-overview": "/app/admin/dashboard",
  };
  return { href: paths[action.view], target: `ai-${action.view}` };
}
