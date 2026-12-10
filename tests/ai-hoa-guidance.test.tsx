// @vitest-environment jsdom
import { act, cleanup, render, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { HoaManagerWorkspace } from "@/components/hoa/HoaManagerWorkspace";
import { showAssistantTarget } from "@/components/ai/showAssistantTarget";
import { requestFilter } from "@/lib/ai-navigation";
import type { HoaManagerDashboard, HoaRequestSummary } from "@/lib/hoa-types";
import { runTool } from "@/lib/server/ai/tools";

const state = vi.hoisted(() => ({
  findAssignment: vi.fn(), findRequests: vi.fn(), refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: state.refresh }) }));
vi.mock("@/components/hoa/ProviderPolicyEditor", () => ({ ProviderPolicyEditor: () => null }));
vi.mock("@/lib/server/db", () => ({ db: {
  communityStaffAssignment: { findFirst: state.findAssignment },
  hoaServiceRequest: { findMany: state.findRequests },
} }));
afterEach(() => { cleanup(); history.replaceState(null, "", "/"); vi.restoreAllMocks(); });

it("guides a scoped tool result to its filtered request list after that HOA's dashboard is ready", async () => {
  const community = { id: "hoa-a", name: "Spring HOA" };
  const request: HoaRequestSummary = {
    id: "roof", communityId: community.id, title: "Roof maintenance", category: "roofing",
    description: "Inspect the roof", kind: "optional_group", status: "open_for_bids",
    recurrenceLabel: null, recurrenceIntervalDays: null, totalOccurrences: 1, minHomes: 1, maxHomes: null,
    opensAt: null, enrollmentClosesAt: null, biddingClosesAt: null, startDate: null, participantsLockedAt: null,
    awardedAt: null, joinedCount: 2, declinedCount: 0, bidCount: 0, viewerResponse: null, createdAt: new Date().toISOString(),
  };
  state.findAssignment.mockImplementation(async ({ where }) =>
    where.userId === "manager-a" && where.communityId === community.id && where.status === "active" ? { community } : null);
  state.findRequests.mockResolvedValue([{ ...request, createdAt: new Date(request.createdAt) }]);
  const result = await runTool("show_workspace", { userId: "manager-a", role: "hoa_staff", isAdmin: false, context: { communityId: community.id } },
    JSON.stringify({ view: "hoa-requests", status: "open" }));
  expect(state.findRequests).toHaveBeenCalledWith(expect.objectContaining({
    where: { communityId: community.id, status: { in: ["collecting_interest", "open_for_bids"] } },
  }));
  const dashboard: HoaManagerDashboard = { communities: [{
    ...community, profile: null, activeMemberCount: 2, units: [], invitations: [], agreements: [], surveys: [],
    bidsByRequest: {}, occurrencesByAgreement: {}, requests: [request, { ...request, id: "old", status: "completed", title: "Past work" }],
  }] };
  const scroll = vi.fn();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: scroll });
  const router = { push: vi.fn(), replace: vi.fn() };
  const controller = new AbortController();
  const shown = showAssistantTarget(result.action, controller.signal, router);
  const href = router.push.mock.calls[0][0] as string;
  history.replaceState(null, "", href);
  expect(scroll).not.toHaveBeenCalled();
  const params = new URL(href, window.location.origin).searchParams;
  render(<HoaManagerWorkspace dashboard={dashboard} communityId={params.get("community")!} status={requestFilter.parse(params.get("status"))} />);
  expect(await shown).toBe(true);
  const focused = scroll.mock.contexts[0] as HTMLElement;
  expect(within(focused).getByRole("heading", { name: "Roof maintenance" })).toBeVisible();
  expect(within(focused).queryByText("Past work")).toBeNull();
  expect(focused.id).toBe("ai-hoa-requests-hoa-a-open");
  act(() => controller.abort());
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});
