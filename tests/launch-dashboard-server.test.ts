import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const findMany = vi.hoisted(() => vi.fn());
const approvals = vi.hoisted(() => vi.fn(async (): Promise<unknown[]> => []));
const emails = vi.hoisted(() => vi.fn(async (_query: unknown): Promise<unknown[]> => []));
vi.mock("@/lib/server/auth", () => ({ requireRole: vi.fn() }));
// Interest sign-ups (#134) are read next to the requests.
vi.mock("@/lib/server/db", () => ({ db: { community: { findMany }, serviceInterest: { groupBy: vi.fn(async () => []) }, communityAnnouncementApproval: { groupBy: approvals }, adminAuditLog: { groupBy: emails } } }));
import AdminLaunchDashboardPage from "@/app/app/admin/launch/page";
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

it("shows when the announcement was approved and when residents were emailed", async () => {
  const hoa = (id: string, name: string) => ({ id, name, type: "hoa", hoaProfile: { onboardingStatus: "manager_active" }, hoaRequests: [request({ id: `${id}-r`, status: "collecting_interest", minHomes: 3 })] });
  findMany.mockResolvedValue([hoa("c1", "Emailed HOA"), hoa("c2", "Waiting HOA")]);
  approvals.mockResolvedValue([{ communityId: "c1", serviceKey: "pool_care", _max: { approvedAt: new Date("2026-12-03T20:00:00Z") } }]);
  emails.mockResolvedValue([{ communityId: "c1", _max: { createdAt: new Date("2026-12-05T20:00:00Z") } }]);
  const { communities } = await getLaunchDashboard();
  const byId = Object.fromEntries(communities.map((community) => [community.id, community]));
  expect(byId.c1).toMatchObject({ rollout: "started", emailedAt: "2026-12-05T20:00:00.000Z", nextStep: "Find 3 more homes" });
  expect(byId.c2).toMatchObject({ rollout: "not_started", approvals: [], emailedAt: null, nextStep: "Send announcement" });
  const html = renderToStaticMarkup(await AdminLaunchDashboardPage());
  expect(html).toMatch(/<\/span> approved Dec 3, 2026/);
  expect(html).toContain("Emailed Dec 5, 2026");
  expect(html).toContain("Not approved");
});
