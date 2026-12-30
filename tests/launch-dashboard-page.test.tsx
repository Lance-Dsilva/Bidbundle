// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ session: "clerk-ops" as string | null, grant: "active" as string | null, communities: vi.fn(), interest: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: state.session }) }));
vi.mock("@/lib/server/db", () => ({ db: {
  user: { findUnique: async () => ({ id: "ops", clerkUserId: state.session, email: "ops@example.invalid", fullName: "Ops", role: "admin", isVerified: true, adminAccess: state.grant ? { email: "ops@example.invalid", level: "admin", status: state.grant, permissions: [], isStaffAccount: false } : null }) },
  community: { findMany: state.communities },
  communityAnnouncementApproval: { groupBy: async () => [] }, adminAuditLog: { groupBy: async () => [] }, serviceInterest: { groupBy: state.interest },
} }));
vi.mock("@/lib/server/hoa", () => ({ isHoaManager: async () => false, HoaWorkflowError: class extends Error {} }));
vi.mock("next/link", () => ({ default: ({ children, href, ...props }: { children: ReactNode; href: string }) => <a href={href} {...props}>{children}</a> }));
import AdminLaunchDashboardPage from "@/app/app/admin/launch/page";

const request = (over: Record<string, unknown> = {}) => ({ id: "r1", status: "open_for_bids", category: "pool_care", minHomes: null, _count: { participations: 0 }, bids: [], agreement: null, ...over });
beforeEach(() => {
  state.session = "clerk-ops"; state.grant = "active";
  state.communities.mockReset().mockResolvedValue([
    { id: "live", name: "Live Oaks", type: "hoa", hoaProfile: { onboardingStatus: "live" }, hoaRequests: [request({ id: "r-live", status: "in_progress", _count: { participations: 6 }, bids: [{ status: "accepted" }, { status: "rejected" }], agreement: { status: "active" } })] },
    { id: "near", name: "Maple Ridge", type: "hoa", hoaProfile: { onboardingStatus: "residents_inviting" }, hoaRequests: [request({ minHomes: 3, _count: { participations: 2 }, bids: [{ status: "submitted" }, { status: "submitted" }] })] },
    { id: "hood", name: "Cedar Hood", type: "neighborhood", hoaProfile: null, hoaRequests: [] },
  ]);
  state.interest.mockReset().mockResolvedValue([]);
});
afterEach(cleanup);

describe("admin launch dashboard page (#134)", () => {
  it("lists communities closest to starting first, with counts from persisted records", async () => {
    render(await AdminLaunchDashboardPage());
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getAllByRole("link")[0].textContent)).toEqual(["Maple Ridge", "Cedar Hood", "Live Oaks"]);
    expect(within(rows[0]).getByText("2 of 3", { exact: false })).toBeInTheDocument();
    expect(within(rows[0]).getByText("2 received", { exact: false })).toBeInTheDocument();
    expect(within(rows[0]).getByRole("link", { name: /Get 1 more quote/ })).toHaveAttribute("href", "/app/admin/communities/near");
    expect(within(rows[1]).getByText("Open a service request")).toBeInTheDocument();
    expect(within(rows[2]).getByText("2 received, 1 chosen", { exact: false })).toBeInTheDocument();
    expect(within(rows[2]).getByText("Active")).toBeInTheDocument();
  });

  it("only reads requests that are heading to or delivering a service and joined homes", async () => {
    await AdminLaunchDashboardPage();
    const query = state.communities.mock.calls[0][0];
    expect(query.where).toEqual({ status: "active" });
    expect(query.select.hoaRequests.where.status.in).not.toContain("draft");
    expect(query.select.hoaRequests.where.status.in).not.toContain("cancelled");
    expect(query.select.hoaRequests.select._count.select.participations).toEqual({ where: { response: "joined" } });
    expect(query.select.hoaRequests.select.bids.where).toEqual({ status: { notIn: ["draft", "withdrawn"] } });
  });

  it("shows interest sign-ups per service for each community, most first, and None yet otherwise", async () => {
    state.interest.mockResolvedValue([
      { communityId: "near", serviceKey: "pest_control", _count: { _all: 2 } },
      { communityId: "near", serviceKey: "gardener", _count: { _all: 5 } },
      { communityId: "hood", serviceKey: "retired_service", _count: { _all: 1 } },
    ]);
    render(await AdminLaunchDashboardPage());
    const [near, hood, live] = screen.getAllByRole("row").slice(1);
    const nearInterest = within(near).getAllByRole("cell")[2];
    expect(within(nearInterest).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Gardener 5", "Pest & mosquito control 2"]);
    expect(within(within(hood).getAllByRole("cell")[2]).getByText("retired_service", { exact: false })).toBeInTheDocument();
    expect(within(live).getAllByRole("cell")[2].textContent).toBe("None yet");
    expect(screen.queryByText("Not tracked yet")).not.toBeInTheDocument();
  });

  it("counts interest only for the communities on the page", async () => {
    await AdminLaunchDashboardPage();
    const query = state.interest.mock.calls[0][0];
    expect(query.by).toEqual(["communityId", "serviceKey"]);
    expect(query.where).toEqual({ communityId: { in: ["live", "near", "hood"] } });
  });

  it("requires a live admin grant before reading communities", async () => {
    state.grant = "revoked";
    await expect(AdminLaunchDashboardPage()).rejects.toThrow("NEXT_REDIRECT");
    state.grant = "active"; state.session = null;
    await expect(AdminLaunchDashboardPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(state.communities).not.toHaveBeenCalled();
    expect(state.interest).not.toHaveBeenCalled();
  });
});
