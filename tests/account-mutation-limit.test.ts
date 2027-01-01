import { describe, expect, it, vi } from "vitest";

const guard = vi.hoisted(() => vi.fn(async () => ({ kind: "rate-limited" as const, retryAfterSeconds: 30 })));

vi.mock("@/lib/server/auth", () => ({
  authorizeRequest: async () => ({ ok: true, user: { id: "user-1", role: "homeowner" } }),
}));
vi.mock("@/lib/server/auth-guard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/auth-guard")>()),
  guardAccountMutation: guard,
}));
// Any database use before the limiter answers fails the test.
vi.mock("@/lib/server/db", () => ({
  db: new Proxy({}, { get: () => { throw new Error("database reached"); } }),
}));

const routes = {
  profile: () => import("@/app/api/profile/route"),
  homeowner: () => import("@/app/api/profile/homeowner/route"),
  provider: () => import("@/app/api/profile/provider/route"),
  accessNotes: () => import("@/app/api/homeowner/access-notes/route"),
  serviceInterest: () => import("@/app/api/homeowner/service-interest/route"),
  notifications: () => import("@/app/api/me/notifications/route"),
  notification: () => import("@/app/api/me/notifications/[notificationId]/route"),
};

describe("per-account limit on settings changes", () => {
  it.each([
    ["profile", "PATCH"], ["homeowner", "PATCH"], ["provider", "PATCH"], ["provider", "PUT"],
    ["accessNotes", "PUT"], ["serviceInterest", "POST"], ["serviceInterest", "DELETE"],
    ["notifications", "POST"], ["notification", "POST"], ["notification", "DELETE"],
  ] as const)("%s %s answers 429 once the limit is reached", async (name, method) => {
    guard.mockClear();
    const route = (await routes[name]()) as unknown as Record<string, (request: Request, context: unknown) => Promise<Response>>;
    const response = await route[method](
      new Request("https://bundleen.test/x", { method, body: "{}", headers: { "content-type": "application/json" } }),
      { params: Promise.resolve({ notificationId: "n1" }) },
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("30");
    expect(guard).toHaveBeenCalledWith("user-1");
  });
});
