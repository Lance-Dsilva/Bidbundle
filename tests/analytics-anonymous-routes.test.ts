import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  cookie: vi.fn(),
  auth: vi.fn(),
  current: vi.fn(),
  authorize: vi.fn(),
  config: vi.fn(),
  guard: vi.fn(),
  grant: vi.fn(),
  observe: vi.fn(),
  withdraw: vi.fn(),
  status: vi.fn(),
  link: vi.fn(),
  withdrawLinked: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: m.cookie }) }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: m.auth,
  currentUser: m.current,
}));
vi.mock("@/lib/server/auth", () => ({ authorizeRequest: m.authorize }));
vi.mock("@/lib/server/product-analytics", () => ({
  analyticsConfig: m.config,
}));
vi.mock("@/lib/server/auth-guard", () => ({
  guardHoaMutation: m.guard,
  guardFailureResponse: () => new Response(null, { status: 429 }),
}));
vi.mock("@/lib/server/anonymous-analytics", () => ({
  ANONYMOUS_COOKIE: "bundleen_analytics_consent",
  ANONYMOUS_TTL_SECONDS: 2592000,
  anonymousTokenHash: () => "hashed-security-key",
  grantAnonymousAnalytics: m.grant,
  observeAnonymousAnalytics: m.observe,
  withdrawAnonymousAnalytics: m.withdraw,
  anonymousAnalyticsStatus: m.status,
  linkAnonymousAnalytics: m.link,
  withdrawLinkedAnonymousAnalytics: m.withdrawLinked,
}));
import { GET, POST } from "@/app/api/analytics/anonymous/route";
import { POST as LINK } from "@/app/api/analytics/anonymous/link/route";
const request = (body: unknown, origin = "https://example.test") =>
  new Request("https://example.test/api/analytics/anonymous", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.resetAllMocks();
  m.config.mockReturnValue({});
  m.guard.mockResolvedValue(null);
  m.auth.mockResolvedValue({ userId: null });
  m.status.mockResolvedValue({ allowed: false, linkable: false });
  m.grant.mockResolvedValue("opaque-cookie");
  m.authorize.mockResolvedValue({
    ok: true,
    user: { id: "resident", clerkUserId: "clerk", role: "homeowner" },
  });
  m.current.mockResolvedValue({
    id: "clerk",
    primaryEmailAddressId: "primary",
    emailAddresses: [
      {
        id: "primary",
        emailAddress: "resident@example.invalid",
        verification: { status: "verified" },
      },
    ],
  });
  m.link.mockResolvedValue(true);
});
it("GET does not grant, collect or set any cookie", async () => {
  const r = await GET();
  expect(r.headers.get("set-cookie")).toBeNull();
  expect(m.grant).not.toHaveBeenCalled();
  expect(m.observe).not.toHaveBeenCalled();
  expect(await r.json()).toEqual({
    enabled: true,
    allowed: false,
    linkable: false,
  });
});
it("explicit grant sets a first-party HttpOnly cookie, never returns bearer in JSON", async () => {
  const r = await POST(request({ action: "allow" }));
  expect(r.headers.get("set-cookie")).toContain("HttpOnly");
  expect(r.headers.get("set-cookie")).toContain("SameSite=lax");
  expect(await r.text()).not.toContain("opaque-cookie");
  expect(m.guard).toHaveBeenCalledWith(
    "analytics-anonymous:hashed-security-key",
  );
});
it("rejects cross-site and caller-supplied time/event/properties before observing", async () => {
  expect(
    (await POST(request({ action: "allow" }, "https://evil.test"))).status,
  ).toBe(403);
  expect(
    (
      await POST(
        request({
          action: "observe",
          context: { kind: "invitation", invitationId: "invite" },
          occurredAt: "2020-01-01",
          event: "joined",
          properties: { email: "private" },
        }),
      )
    ).status,
  ).toBe(400);
  expect(m.grant).not.toHaveBeenCalled();
  expect(m.observe).not.toHaveBeenCalled();
});
it("signed-in sessions cannot append anonymous activity after login", async () => {
  m.auth.mockResolvedValue({ userId: "clerk" });
  expect(
    (
      await POST(
        request({
          action: "observe",
          context: { kind: "invitation", invitationId: "invite" },
        }),
      )
    ).status,
  ).toBe(409);
  expect(m.observe).not.toHaveBeenCalled();
});
it("disabled analytics cannot create a browser consent", async () => {
  m.config.mockReturnValue(null);
  expect((await POST(request({ action: "allow" }))).status).toBe(204);
  expect(m.grant).not.toHaveBeenCalled();
});
it("withdrawal remains usable when export is disabled", async () => {
  m.config.mockReturnValue(null);
  m.cookie.mockReturnValue({ value: "prior" });
  expect((await POST(request({ action: "withdraw" }))).status).toBe(200);
  expect(m.withdraw).toHaveBeenCalledWith("prior");
});
it("link requires a separate exact action and authenticated verified primary identity", async () => {
  expect((await LINK(request({ allowed: true }))).status).toBe(400);
  m.current.mockResolvedValue({
    id: "clerk",
    primaryEmailAddressId: "primary",
    emailAddresses: [
      {
        id: "primary",
        emailAddress: "resident@example.invalid",
        verification: { status: "unverified" },
      },
    ],
  });
  expect(
    (await LINK(request({ action: "link-browser-activity" }))).status,
  ).toBe(403);
  expect(m.link).not.toHaveBeenCalled();
});
it("successful explicit link consumes browser cookie and passes verified actor only", async () => {
  m.cookie.mockReturnValue({ value: "prior" });
  const r = await LINK(request({ action: "link-browser-activity" }));
  expect(r.status).toBe(200);
  expect(m.link).toHaveBeenCalledWith(
    "prior",
    "resident",
    "resident@example.invalid",
  );
  expect(r.headers.get("set-cookie")).toContain("Max-Age=0");
});
it("changed-role accounts retain withdrawal but cannot link", async () => {
  m.authorize.mockResolvedValue({
    ok: true,
    user: { id: "resident", role: "provider" },
  });
  expect(
    (await LINK(request({ action: "link-browser-activity" }))).status,
  ).toBe(403);
  expect(
    (await LINK(request({ action: "withdraw-linked-activity" }))).status,
  ).toBe(200);
  expect(m.withdrawLinked).toHaveBeenCalledWith("resident");
});
it("missing account consent refuses linking without consuming retry cookie", async () => {
  m.link.mockResolvedValue(false);
  const r = await LINK(request({ action: "link-browser-activity" }));
  expect(r.status).toBe(409);
  expect(r.headers.get("set-cookie")).toBeNull();
});
