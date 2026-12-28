import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  session: "clerk-ops" as string | null,
  role: "admin",
  grant: "active" as string,
  guard: vi.fn(),
  admins: vi.fn(),
  create: vi.fn((args: unknown) => ({ op: "create", args })),
  findMany: vi.fn(),
  count: vi.fn(),
  notices: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: state.session }) }));
vi.mock("@/lib/server/hoa", () => ({ isHoaManager: async () => false, HoaWorkflowError: class extends Error {} }));
vi.mock("@/lib/server/db", () => ({ db: {
  user: {
    findMany: state.admins,
    findUnique: async () => ({ id: "ops", clerkUserId: state.session, email: "ops@example.invalid", fullName: "Ops", role: state.role, isVerified: true, adminAccess: { email: "ops@example.invalid", level: "admin", status: state.grant, permissions: [], isStaffAccount: false } }),
  },
  websiteInquiry: { create: state.create, findMany: state.findMany, count: state.count },
  $transaction: state.transaction,
} }));
vi.mock("@/lib/server/notifications", () => ({ buildPreferenceAwareNotificationOps: state.notices }));
vi.mock("@/lib/server/community-interest-guard", async (original) => ({ ...await original<typeof import("@/lib/server/community-interest-guard")>(), guardWebsiteInquiry: state.guard }));

import { GET } from "@/app/api/admin/website-inquiries/route";
import { POST } from "@/app/api/website-inquiries/route";
import { MAX_WEBSITE_INQUIRY_BODY_BYTES } from "@/lib/validation/website-inquiry";

const address = { kind: "address", street: " 100  Sample St ", city: "Irvine", zip: "92614", hoa: "Sample HOA", service: "both", email: " Resident@Example.org " };
const contact = { kind: "contact", email: "a@example.org", message: "Line one\r\nLine two" };
const post = (body: unknown) => POST(new Request("https://bundleen.test/api/website-inquiries", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
}));
const get = (query = "") => GET(new Request(`https://bundleen.test/api/admin/website-inquiries${query}`));

beforeEach(() => {
  vi.clearAllMocks();
  state.session = "clerk-ops"; state.role = "admin"; state.grant = "active";
  state.guard.mockResolvedValue(null);
  state.admins.mockResolvedValue([{ id: "admin-1", email: "one@example.invalid" }, { id: "admin-2", email: "two@example.invalid" }]);
  state.notices.mockResolvedValue(["notice-op"]);
  state.transaction.mockResolvedValue([]);
  state.findMany.mockResolvedValue([]);
  state.count.mockResolvedValue(0);
});

describe("public homepage inquiries", () => {
  it("saves the inquiry and its admin notices in one transaction", async () => {
    const response = await post(address);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ received: true });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(state.create).toHaveBeenCalledWith({ data: {
      id: expect.any(String), kind: "address", email: "resident@example.org", addressLine1: "100 Sample St",
      city: "Irvine", postalCode: "92614", communityName: "Sample HOA", service: "both",
    } });
    expect(state.transaction).toHaveBeenCalledWith([expect.objectContaining({ op: "create" }), "notice-op"]);
  });

  it("notifies only active admins and never puts the visitor's details in a notice", async () => {
    await post(address);
    expect(state.admins).toHaveBeenCalledWith(expect.objectContaining({ where: { role: "admin", adminAccess: { status: "active" } } }));
    const notices = state.notices.mock.calls[0][0];
    expect(notices).toHaveLength(2);
    expect(new Set(notices.map((notice: { dedupeKey: string }) => notice.dedupeKey)).size).toBe(2);
    expect(notices[0]).toMatchObject({ userId: "admin-1", email: "one@example.invalid", emailPolicy: "required", linkPath: "/app/admin/website-inquiries" });
    expect(JSON.stringify(notices)).not.toMatch(/Sample|92614|Irvine|resident@/i);
  });

  it("still saves the inquiry when there is no active admin", async () => {
    state.admins.mockResolvedValue([]);
    state.notices.mockResolvedValue([]);
    expect((await post(contact)).status).toBe(201);
    expect(state.transaction).toHaveBeenCalledWith([expect.objectContaining({ op: "create" })]);
  });

  it("keeps line breaks in a message", async () => {
    await post(contact);
    expect(state.create).toHaveBeenCalledWith({ data: expect.objectContaining({ message: "Line one\nLine two" }) });
  });

  it("accepts the longest message the form allows, in any script", async () => {
    expect((await post({ ...contact, message: "\u{1F3E1}".repeat(1_000) })).status).toBe(201);
    expect(MAX_WEBSITE_INQUIRY_BODY_BYTES).toBeGreaterThan(2_000 * 6);
  });

  it.each([
    { ...address, zip: "9261" }, { ...address, service: "roofing" }, { ...address, role: "admin" },
    { ...contact, email: "bad" }, { ...contact, message: "  " }, { ...contact, message: "x".repeat(2_001) },
    { kind: "other", email: "a@example.org" }, { kind: "board", email: "a@example.org" },
  ])("refuses an invalid inquiry without saving it: %#", async (body) => {
    expect((await post(body)).status).toBe(400);
    expect(state.transaction).not.toHaveBeenCalled();
  });

  it.each([{ status: 403, error: "Wrong origin" }, { status: 429, error: "Slow down", retryAfterSeconds: 31 }, { status: 503, error: "Unavailable" }])("stops at the abuse guard: $status", async (failure) => {
    state.guard.mockResolvedValue(failure);
    const response = await post(address);
    expect(response.status).toBe(failure.status);
    if (failure.status === 429) expect(response.headers.get("Retry-After")).toBe("31");
    expect(state.transaction).not.toHaveBeenCalled();
  });

  it("never confirms a failed save or leaks the visitor's details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    state.transaction.mockRejectedValue(new Error("resident@example.org 100 Sample St"));
    const response = await post(address);
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toMatch(/resident|Sample/);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("admin inquiry list", () => {
  it("returns a bounded page to an active admin", async () => {
    state.findMany.mockResolvedValue([{ id: "i1", kind: "contact", createdAt: new Date("2026-12-28T12:00:00Z") }]);
    state.count.mockResolvedValue(21);
    const response = await get("?page=2");
    expect(response.status).toBe(200);
    expect(state.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 20 }));
    expect(await response.json()).toMatchObject({ items: [{ id: "i1", createdAt: "2026-12-28T12:00:00.000Z" }], total: 21, page: 2 });
  });

  it.each(["homeowner", "provider"])("denies a %s", async (role) => {
    state.role = role;
    expect((await get()).status).toBe(403);
    expect(state.findMany).not.toHaveBeenCalled();
  });

  it("denies signed-out callers and revoked admins", async () => {
    state.session = null;
    expect((await get()).status).toBe(401);
    state.session = "clerk-ops"; state.grant = "revoked";
    expect((await get()).status).toBe(403);
    expect(state.findMany).not.toHaveBeenCalled();
  });

  it.each(["?page=0", "?pageSize=51", "?page=1&page=2", "?userId=x"])("rejects %s", async (query) => {
    expect((await get(query)).status).toBe(400);
  });
});
