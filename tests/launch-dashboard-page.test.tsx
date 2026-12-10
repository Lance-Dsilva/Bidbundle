// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ session: "clerk-ops" as string | null, grant: "active" as string | null, communities: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: state.session }) }));
vi.mock("@/lib/server/db", () => ({ db: {
  user: { findUnique: async () => ({ id: "ops", clerkUserId: state.session, email: "ops@example.invalid", fullName: "Ops", role: "admin", isVerified: true, adminAccess: state.grant ? { email: "ops@example.invalid", level: "admin", status: state.grant, permissions: [], isStaffAccount: false } : null }) },
  community: { findMany: state.communities },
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

  it("requires a live admin grant before reading communities", async () => {
    state.grant = "revoked";
    await expect(AdminLaunchDashboardPage()).rejects.toThrow("NEXT_REDIRECT");
    state.grant = "active"; state.session = null;
    await expect(AdminLaunchDashboardPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(state.communities).not.toHaveBeenCalled();
  });
});
