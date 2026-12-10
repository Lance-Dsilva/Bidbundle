import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  userId: "clerk-1" as string | null,
  identity: null as Record<string, unknown> | null,
  profile: null as { id: string; role: string } | null,
  isManager: false,
  activate: vi.fn(async () => false),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: state.userId }),
  currentUser: async () => state.identity,
}));

vi.mock("@/lib/server/db", () => ({
  db: { user: { findUnique: async () => state.profile } },
}));

vi.mock("@/lib/server/admin-access", () => ({
  activateApprovedAdminIdentity: state.activate,
}));

vi.mock("@/lib/server/hoa", () => ({
  isHoaManager: async () => state.isManager,
}));

const { GET } = await import("@/app/auth/continue/route");

async function destination() {
  const response = await GET(new Request("https://bundleen.test/auth/continue"));
  expect(response.status).toBe(307);
  return new URL(response.headers.get("location")!).pathname;
}

beforeEach(() => {
  state.userId = "clerk-1";
  state.identity = {
    id: "clerk-1",
    primaryEmailAddressId: "email-1",
    emailAddresses: [
      { id: "email-1", emailAddress: "Pat@Example.com", verification: { status: "verified" } },
    ],
    fullName: "Pat Example",
    firstName: "Pat",
    lastName: "Example",
  };
  state.profile = { id: "user-1", role: "homeowner" };
  state.isManager = false;
  state.activate.mockClear();
});

describe("/auth/continue route handler (#104)", () => {
  it("sends a request with no session to /sign-in", async () => {
    state.userId = null;
    expect(await destination()).toBe("/sign-in");
    expect(state.activate).not.toHaveBeenCalled();
  });

  it("sends a user with no Bundleen profile to profile setup", async () => {
    state.profile = null;
    expect(await destination()).toBe("/get-started/profile");
  });

  it("sends a user with an unrecognised role to profile setup", async () => {
    state.profile = { id: "user-1", role: "superuser" };
    expect(await destination()).toBe("/get-started/profile");
  });

  it("sends a legacy homeowner who manages an HOA to the HOA dashboard", async () => {
    state.isManager = true;
    expect(await destination()).toBe("/app/hoa/dashboard");
  });

  it.each([
    ["homeowner", "/app/homeowner/dashboard"],
    ["provider", "/app/provider/dashboard"],
    ["hoa_staff", "/app/hoa/dashboard"],
    ["admin", "/app/admin/dashboard"],
  ])("sends a %s to %s", async (role, path) => {
    state.profile = { id: "user-1", role };
    expect(await destination()).toBe(path);
  });

  it("activates admin identity only from the session's primary email", async () => {
    await destination();
    expect(state.activate).toHaveBeenCalledWith({
      clerkUserId: "clerk-1",
      email: "Pat@Example.com",
      emailVerified: true,
      fullName: "Pat Example",
    });
  });

  it("reports an unverified primary email as unverified", async () => {
    (state.identity!.emailAddresses as { verification: { status: string } }[])[0].verification
      .status = "unverified";
    await destination();
    expect(state.activate).toHaveBeenCalledWith(
      expect.objectContaining({ emailVerified: false }),
    );
  });

  it("falls back to the email local part when Clerk has no name", async () => {
    Object.assign(state.identity!, { fullName: null, firstName: null, lastName: null });
    await destination();
    expect(state.activate).toHaveBeenCalledWith(expect.objectContaining({ fullName: "Pat" }));
  });

  it("is never statically cached or stored by an intermediary", async () => {
    const route = await import("@/app/auth/continue/route");
    expect(route.dynamic).toBe("force-dynamic");
    const response = await GET(new Request("https://bundleen.test/auth/continue"));
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
