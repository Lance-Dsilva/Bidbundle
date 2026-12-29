import { expect, it, vi } from "vitest";

const findMany = vi.hoisted(() => vi.fn());
// Interest sign-ups (#134) are read next to the requests.
vi.mock("@/lib/server/db", () => ({ db: { community: { findMany }, serviceInterest: { groupBy: vi.fn(async () => []) } } }));
import { getLaunchDashboard } from "@/lib/server/launch-dashboard";

const request = (change: Record<string, unknown>) => ({
  id: "r1", status: "awarded", category: "pool_care", minHomes: null, serviceTemplateKey: null,
  _count: { participations: 0 }, bids: [], agreement: null, ...change,
});

it("counts enrolled homes for standard services and participations for the rest", async () => {
  findMany.mockResolvedValue([{ id: "c1", name: "Example HOA", type: "hoa", hoaProfile: { onboardingStatus: "live" }, hoaRequests: [
    request({ id: "standard", serviceTemplateKey: "pool_weekly", agreement: { status: "active", _count: { templateEnrollments: 5 } } }),
    request({ id: "standard-open", serviceTemplateKey: "pool_weekly", status: "open_for_bids" }),
    request({ id: "group", status: "collecting_interest", _count: { participations: 3 } }),
  ] }]);
  const { communities } = await getLaunchDashboard();
  const joined = Object.fromEntries(communities[0].services.map((service) => [service.requestId, service.joinedHomes]));
  expect(joined).toEqual({ standard: 5, "standard-open": 0, group: 3 });
});
