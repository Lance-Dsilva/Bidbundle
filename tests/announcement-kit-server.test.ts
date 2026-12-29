import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  community: { findFirst: vi.fn(), findUnique: vi.fn() },
  staff: { findFirst: vi.fn() },
  requests: { findMany: vi.fn() },
  publicShare: { upsert: vi.fn(), create: vi.fn() },
  approval: { findUnique: vi.fn(), findFirst: vi.fn(), createMany: vi.fn() },
}));
vi.mock("@/lib/server/db", () => ({
  db: { hoaServiceRequest: mocks.requests, community: mocks.community, communityStaffAssignment: mocks.staff, communityPublicShare: mocks.publicShare, communityAnnouncementApproval: mocks.approval },
}));

import type { SessionUser } from "@/lib/server/auth";
import { getAnnouncementKit } from "@/lib/server/announcement-kit";
import { canonicalCommunityUrl } from "@/lib/server/public-request-sharing";

const token = "T".repeat(32);
const user = (overrides: Partial<SessionUser> = {}): SessionUser => ({
  id: "manager_a", clerkUserId: "clerk", email: "m@example.com", name: "M", role: "hoa_staff", isVerified: true,
  adminAccessLevel: null, adminIsStaffAccount: false, adminPermissions: [], ...overrides,
});

// Staff assignments that exist: manager_a manages community A only.
function staffTable(rows: Array<{ userId: string; communityId: string; role: string; status: string }>) {
  mocks.staff.findFirst.mockImplementation(async ({ where }) => rows.find((row) =>
    row.userId === where.userId && row.communityId === where.communityId &&
    row.status === where.status && (typeof where.role === "string" ? [where.role] : where.role.in as string[]).includes(row.role)) ? { id: "assignment" } : null);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("PUBLIC_REQUEST_SHARING", "1");
  vi.stubEnv("BUNDLEEN_APP_URL", "https://bundleen.com");
  mocks.community.findFirst.mockImplementation(async ({ where }) =>
    ["A", "B"].includes(where.id) && where.type === "hoa" && where.status === "active" ? { id: where.id, name: `Community ${where.id}`, hoaProfile: null } : null);
  mocks.community.findUnique.mockResolvedValue({ name: "Community A", hoaProfile: { displayName: "Oak Ridge Estates" }, publicShare: { token } });
  mocks.requests.findMany.mockResolvedValue([{ category: "pool_care" }]);
  staffTable([
    { userId: "manager_a", communityId: "A", role: "hoa_manager", status: "active" },
    { userId: "team_a", communityId: "A", role: "hoa_team", status: "active" },
    { userId: "revoked_a", communityId: "A", role: "hoa_manager", status: "revoked" },
    { userId: "board_a", communityId: "A", role: "hoa_board", status: "active" },
    { userId: "manager_b", communityId: "B", role: "hoa_manager", status: "active" },
  ]);
});

describe("getAnnouncementKit authorization", () => {
  it.each(["manager_a", "team_a"])("allows %s, staff of this HOA", async (id) => {
    const kit = await getAnnouncementKit(user({ id }), "A", "pool_care");
    expect(kit.status).toBe("ready");
    // Reading the page never records an approval, and only the manager may approve.
    expect(kit.status === "ready" && kit.review?.canApprove).toBe(id === "manager_a");
    expect(mocks.approval.createMany).not.toHaveBeenCalled();
  });

  it.each(["manager_b", "revoked_a", "board_a"])("denies %s with 403 and reads no share data", async (id) => {
    await expect(getAnnouncementKit(user({ id }), "A", "pool_care")).rejects.toMatchObject({ status: 403 });
    expect(mocks.community.findUnique).not.toHaveBeenCalled();
  });

  it("denies a plain resident", async () => {
    await expect(getAnnouncementKit(user({ id: "resident", role: "homeowner" }), "A", "pool_care")).rejects.toMatchObject({ status: 403 });
  });

  it("allows an admin with an access level, denies a stale admin role without one", async () => {
    expect((await getAnnouncementKit(user({ id: "admin", role: "admin", adminAccessLevel: "admin" }), "B", "pool_care")).status).toBe("ready");
    await expect(getAnnouncementKit(user({ id: "admin", role: "admin", adminAccessLevel: null }), "B", "pool_care")).rejects.toMatchObject({ status: 403 });
  });

  it("rejects an unknown community and an unknown service", async () => {
    await expect(getAnnouncementKit(user(), "missing", "pool_care")).rejects.toMatchObject({ status: 403 });
    await expect(getAnnouncementKit(user(), "A", "no_such_service")).rejects.toMatchObject({ status: 404 });
  });
});

describe("getAnnouncementKit content", () => {
  it("returns a ready kit with the HOA display name, configured-origin URL and an SVG QR code", async () => {
    const kit = await getAnnouncementKit(user(), "A", "pool_care");
    if (kit.status !== "ready") throw new Error("expected ready");
    expect(kit.signUpUrl).toBe(`https://bundleen.com/c/${token}`);
    expect(kit.kit.communityName).toBe("Oak Ridge Estates");
    expect(kit.kit.email.body).toContain(kit.signUpUrl);
    expect(kit.qrSvg).toMatch(/^<svg[\s\S]*<\/svg>\s*$/);
    expect(mocks.publicShare.upsert).not.toHaveBeenCalled();
    expect(mocks.publicShare.create).not.toHaveBeenCalled();
  });

  it.each([{ requests: [] }, { requests: [{ category: "lawn" }] }])("withholds links when no visible request matches the selected service: %j", async ({ requests }) => {
    mocks.requests.findMany.mockResolvedValue(requests);
    const kit = await getAnnouncementKit(user(), "A", "pool_care");
    expect(kit).toMatchObject({ status: "not_ready", reason: "no_service_share" });
    expect(kit).not.toHaveProperty("signUpUrl");
    expect(kit).not.toHaveProperty("qrSvg");
    expect(mocks.requests.findMany).toHaveBeenCalledWith({
      where: { communityId: "A", kind: "optional_group", status: { in: ["collecting_interest", "open_for_bids", "bidding_closed", "awarded", "scheduled", "in_progress"] }, publicShare: { enabled: true } },
      select: { category: true }, orderBy: { createdAt: "desc" }, take: 100,
    });
  });

  it("recognizes a public request's historical service alias", async () => {
    mocks.requests.findMany.mockResolvedValue([{ category: "pool_cleaning" }]);
    expect((await getAnnouncementKit(user(), "A", "pool_care")).status).toBe("ready");
  });

  it("falls back to the community name when there is no display name", async () => {
    mocks.community.findUnique.mockResolvedValue({ name: "Community A", hoaProfile: { displayName: "  " }, publicShare: { token } });
    const kit = await getAnnouncementKit(user(), "A", "pool_care");
    expect(kit.communityName).toBe("Community A");
  });

  it("uses the configured app URL, never a Host header, and fails closed on a non-https origin", async () => {
    vi.stubEnv("BUNDLEEN_APP_URL", "https://staging.bundleen.com");
    const kit = await getAnnouncementKit(user(), "A", "pool_care");
    expect(kit.status === "ready" && kit.signUpUrl).toBe(`https://staging.bundleen.com/c/${token}`);
    vi.stubEnv("BUNDLEEN_APP_URL", "http://bundleen.com");
    await expect(getAnnouncementKit(user(), "A", "pool_care")).rejects.toThrow();
  });

  it("is not ready, with no URL or QR, when public sharing is off", async () => {
    vi.stubEnv("PUBLIC_REQUEST_SHARING", "0");
    const kit = await getAnnouncementKit(user(), "A", "pool_care");
    expect(kit).toEqual({ status: "not_ready", reason: "sharing_off", communityName: "Oak Ridge Estates", serviceKey: "pool_care", serviceName: "Weekly pool care" });
    expect(JSON.stringify(kit)).not.toContain(token);
  });

  it("is not ready when the community has no public share yet, and creates none", async () => {
    mocks.community.findUnique.mockResolvedValue({ name: "Community A", hoaProfile: null, publicShare: null });
    const kit = await getAnnouncementKit(user(), "A", "pool_care");
    expect(kit).toMatchObject({ status: "not_ready", reason: "no_share" });
    expect(kit).not.toHaveProperty("qrSvg");
    expect(mocks.publicShare.upsert).not.toHaveBeenCalled();
    expect(mocks.publicShare.create).not.toHaveBeenCalled();
  });
});

describe("canonicalCommunityUrl", () => {
  it("builds the community page URL from the configured https origin", () => {
    expect(canonicalCommunityUrl(token)).toBe(`https://bundleen.com/c/${token}`);
  });
  it.each(["", "short", "../../evil", "T".repeat(31), "T".repeat(33), "a/b".padEnd(32, "a"), "https://evil.example"])("rejects malformed token %s", (value) => {
    expect(() => canonicalCommunityUrl(value)).toThrow();
  });
  it.each(["http://bundleen.com", "https://user:pw@bundleen.com", "https://bundleen.com/sub", "https://bundleen.com/?x=1"])("rejects origin %s", (origin) => {
    vi.stubEnv("BUNDLEEN_APP_URL", origin);
    expect(() => canonicalCommunityUrl(token)).toThrow();
  });
});
