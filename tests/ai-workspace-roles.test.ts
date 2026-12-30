import { beforeEach, expect, it, vi } from "vitest";
import { runTool } from "@/lib/server/ai/tools";
import { resolveAiNavigation } from "@/lib/ai-navigation";

const mocks = vi.hoisted(() => ({
  providerWorkspace: vi.fn(), homeownerBids: vi.fn(), recentBids: vi.fn(),
  reviews: vi.fn(), upcomingVisits: vi.fn(), communityCount: vi.fn(),
}));
vi.mock("@/lib/server/hoa-market", () => ({ getProviderHoaWorkspace: mocks.providerWorkspace }));
vi.mock("@/lib/server/marketplace-reads", () => ({ listHomeownerBids: mocks.homeownerBids }));
vi.mock("@/lib/server/db", () => ({ db: {
  community: { count: mocks.communityCount },
  hoaServiceRequest: { groupBy: async () => [] },
  serviceBid: { groupBy: async () => [], findMany: mocks.recentBids },
  providerProfile: { count: async () => 0 },
  serviceVisit: { findMany: mocks.upcomingVisits },
  review: { aggregate: mocks.reviews },
} }));

const provider = { role: "provider" as const, userId: "provider-a", isAdmin: false };
const homeowner = { role: "homeowner" as const, userId: "resident-b", isAdmin: false };
beforeEach(() => vi.resetAllMocks());

it("returns only eligible marketplace opportunities, even if a prior quote was in a different community", async () => {
  mocks.providerWorkspace.mockResolvedValue({
    feed: [{ requestId: "permitted", title: "Roof", communityName: "River", category: "roofing", myBid: null }],
    agreements: [], occurrencesByAgreement: {}, bids: [],
  });
  mocks.recentBids.mockResolvedValue([{
    id: "previous-quote", request: { title: "Earlier roof", communityId: "previous", community: { name: "Previous" } },
    status: "rejected", submittedAt: new Date(), amountCents: 12000,
  }]);
  mocks.reviews.mockResolvedValue({ _avg: { rating: null }, _count: { _all: 0 } });
  const pipeline = await runTool("get_provider_pipeline", provider, "{}");
  expect(mocks.providerWorkspace).toHaveBeenCalledWith(provider.userId);
  expect(pipeline.data).toMatchObject({ eligibleOpenRequests: [{ id: "permitted", communityName: "River" }] });
  const action = await runTool("show_workspace", provider, '{"view":"provider-feed"}');
  expect(resolveAiNavigation(action.action)).toEqual({ href: "/app/provider/job-feed", target: "ai-provider-feed" });
  expect(action.data).toMatchObject({ opportunities: [{ title: "Roof" }], total: 1 });
  await expect(runTool("show_workspace", homeowner, '{"view":"provider-feed"}')).rejects.toMatchObject({ status: 403 });
});

it("reads the authenticated homeowner's quotes using the same account query as the bid list", async () => {
  mocks.homeownerBids.mockResolvedValue([{ requestTitle: "Hedges", amountCents: 3500, currency: "usd", providerName: "Garden team", privateNotes: "omit" }]);
  const result = await runTool("show_workspace", homeowner, '{"view":"homeowner-bids"}');
  expect(mocks.homeownerBids).toHaveBeenCalledWith(homeowner.userId);
  expect(JSON.stringify(result.data)).not.toContain("privateNotes");
  expect(resolveAiNavigation(result.action)?.target).toBe("ai-homeowner-bids");
  await expect(runTool("show_workspace", provider, '{"view":"homeowner-bids"}')).rejects.toMatchObject({ status: 403 });
});

it("scopes the provider schedule and gates the operations summary", async () => {
  mocks.upcomingVisits.mockResolvedValue([]);
  const schedule = await runTool("show_workspace", provider, '{"view":"provider-schedule"}');
  expect(mocks.upcomingVisits).toHaveBeenCalledWith(expect.objectContaining({ where: { AND: [
    expect.anything(), { occurrence: { agreement: { providerUserId: provider.userId } } },
  ] } }));
  expect(resolveAiNavigation(schedule.action)?.target).toBe("ai-provider-schedule");
  await expect(runTool("show_workspace", provider, '{"view":"admin-overview"}')).rejects.toMatchObject({ status: 403 });
  expect(mocks.communityCount).not.toHaveBeenCalled();
  mocks.communityCount.mockResolvedValue(3);
  const overview = await runTool("show_workspace", { role: "admin", userId: "ops", isAdmin: true }, '{"view":"admin-overview"}');
  expect(overview.data).toMatchObject({ activeCommunities: 3 });
  expect(resolveAiNavigation(overview.action)?.target).toBe("ai-admin-overview");
});

it("tells a provider about a planned visit that has no time set yet", async () => {
  const serviceDate = new Date(new Date().setUTCHours(0, 0, 0, 0));
  mocks.upcomingVisits.mockResolvedValue([{ id: "v1", scheduledDate: null, occurrence: { serviceDate }, windowStart: null, windowEnd: null, status: "unscheduled", unit: { label: "1003" } }]);
  const schedule = await runTool("get_service_schedule", provider, "{}");
  // Today's visit counts, and the filter no longer needs a time.
  expect(mocks.upcomingVisits.mock.calls[0][0].where.AND[0]).toMatchObject({ occurrence: { serviceDate: { gte: serviceDate } } });
  expect(JSON.stringify(mocks.upcomingVisits.mock.calls[0][0].where)).not.toContain("scheduledDate");
  expect(schedule.data).toMatchObject({ visits: [{ stopLabel: "1003", serviceDate: serviceDate.toISOString(), status: "unscheduled" }] });

  mocks.providerWorkspace.mockResolvedValue({ feed: [], agreements: [], bids: [], occurrencesByAgreement: { a: [{ serviceDate: serviceDate.toISOString(), visits: [{ id: "v1", stopLabel: "1003", scheduledDate: null, status: "unscheduled" }] }] } });
  mocks.recentBids.mockResolvedValue([]);
  mocks.reviews.mockResolvedValue({ _avg: { rating: null }, _count: { _all: 0 } });
  expect((await runTool("get_provider_pipeline", provider, "{}")).data).toMatchObject({ upcomingVisits: [{ id: "v1" }] });
});
