import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  session: "clerk-1" as string | null,
  role: "homeowner",
  guard: vi.fn(),
  add: vi.fn(),
  remove: vi.fn(),
  list: vi.fn(),
  visitor: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: state.session }) }));
vi.mock("@/lib/server/db", () => ({ db: { serviceCatalogStatus: { findMany: async () => [] }, user: { findUnique: async () => ({ id: "user-1", clerkUserId: state.session, email: "res@example.com", fullName: "Res", role: state.role, isVerified: true, adminAccess: null }) } } }));
vi.mock("@/lib/server/hoa", () => ({ isHoaManager: async () => false, HoaWorkflowError: class extends Error {} }));
vi.mock("@/lib/server/service-interest", () => ({
  addResidentInterest: state.add,
  removeResidentInterest: state.remove,
  listResidentInterests: state.list,
  submitVisitorInterest: state.visitor,
}));
vi.mock("@/lib/server/community-interest-guard", async (original) => ({ ...await original<typeof import("@/lib/server/community-interest-guard")>(), guardServiceInterest: state.guard }));

import * as resident from "@/app/api/homeowner/service-interest/route";
import { POST as visitorPost } from "@/app/api/service-interest/route";

function req(path: string, method: string, body?: unknown) {
  return new Request(`https://bundleen.test/api/${path}`, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
}

beforeEach(() => {
  state.session = "clerk-1";
  state.role = "homeowner";
  for (const fn of [state.add, state.remove, state.visitor]) fn.mockReset().mockResolvedValue(undefined);
  state.list.mockReset().mockResolvedValue(["solar_cleaning"]);
  state.guard.mockReset().mockResolvedValue(null);
});

describe("resident interest routes", () => {
  it("lists coming-soon services with the resident's choices", async () => {
    const response = await resident.GET();
    expect(response.status).toBe(200);
    const { services } = await response.json();
    expect(services.find((s: { key: string }) => s.key === "solar_cleaning")).toMatchObject({ interested: true });
    expect(services.find((s: { key: string }) => s.key === "pet_waste")).toMatchObject({ interested: false });
    expect(services.some((s: { key: string }) => s.key === "pool_care")).toBe(false);
    expect(state.list).toHaveBeenCalledWith("user-1");
  });

  it("adds and removes interest for the session's account only", async () => {
    expect((await resident.POST(req("homeowner/service-interest", "POST", { serviceKey: "pet_waste" }))).status).toBe(200);
    expect(state.add).toHaveBeenCalledWith("user-1", "pet_waste");
    expect((await resident.DELETE(req("homeowner/service-interest", "DELETE", { serviceKey: "pet_waste" }))).status).toBe(200);
    expect(state.remove).toHaveBeenCalledWith("user-1", "pet_waste");
  });

  it.each([{ serviceKey: "pool_care" }, { serviceKey: "pet_waste", userId: "someone-else" }, {}])("rejects %j", async (body) => {
    expect((await resident.POST(req("homeowner/service-interest", "POST", body))).status).toBe(400);
    expect(state.add).not.toHaveBeenCalled();
  });

  it("answers 401 signed out and 403 for other roles, so the homepage can ask for an email instead", async () => {
    state.session = null;
    expect((await resident.POST(req("homeowner/service-interest", "POST", { serviceKey: "pet_waste" }))).status).toBe(401);
    state.session = "clerk-1";
    state.role = "provider";
    expect((await resident.POST(req("homeowner/service-interest", "POST", { serviceKey: "pet_waste" }))).status).toBe(403);
    expect(state.add).not.toHaveBeenCalled();
  });
});

describe("visitor interest route", () => {
  const input = { serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 Oak St", postalCode: "92618" };

  it("returns a blind receipt", async () => {
    const response = await visitorPost(req("service-interest", "POST", input));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ received: true });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(state.visitor).toHaveBeenCalledWith(input);
  });

  it("is rate limited before anything is read", async () => {
    state.guard.mockResolvedValue({ status: 429, error: "Too many", retryAfterSeconds: 9 });
    const response = await visitorPost(req("service-interest", "POST", input));
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("9");
    expect(state.visitor).not.toHaveBeenCalled();
  });

  it.each([{ ...input, postalCode: "abc" }, { ...input, serviceKey: "gardener" }, { ...input, communityId: "hoa-1" }])("rejects %j", async (body) => {
    expect((await visitorPost(req("service-interest", "POST", body))).status).toBe(400);
    expect(state.visitor).not.toHaveBeenCalled();
  });

  it("does not leak the email or address when saving fails", async () => {
    state.visitor.mockRejectedValue(new Error("jo@example.com 12 Oak St"));
    const response = await visitorPost(req("service-interest", "POST", input));
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toMatch(/jo@|Oak/);
  });
});
