import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ guard: vi.fn(), submit: vi.fn(), join: vi.fn(), session: null as string | null }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: state.session }) }));
vi.mock("@/lib/server/db", () => ({ db: { user: { findUnique: async () => ({ id: "user-1" }) } } }));
vi.mock("@/lib/server/address-verification", () => ({ AddressUnresolvedError: class extends Error { status = 503; } }));
vi.mock("@/lib/server/community-address-requests", () => ({ submitAddressRequest: state.submit, submitJoinRequest: state.join }));
vi.mock("@/lib/server/community-interest-guard", async (original) => ({ ...await original<typeof import("@/lib/server/community-interest-guard")>(), guardAddressRequest: state.guard }));

import { POST } from "@/app/api/community-address-requests/route";

const input = { addressLine1: "12 Oak St", locality: "Irvine", region: "CA", postalCode: "92618" };
const req = (body: unknown) => new Request("https://bundleen.test/api/community-address-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

beforeEach(() => {
  state.session = null;
  state.guard.mockReset().mockResolvedValue(null);
  state.submit.mockReset().mockResolvedValue({ status: "requested" });
});

describe("request to be added route", () => {
  it("returns the outcome and records the signed-in account when there is one", async () => {
    const response = await POST(req(input));
    expect(await response.json()).toEqual({ status: "requested" });
    expect(state.submit).toHaveBeenCalledWith({ ...input, unit: null, email: null }, null);
    state.session = "clerk-1";
    await POST(req(input));
    expect(state.submit).toHaveBeenLastCalledWith({ ...input, unit: null, email: null }, "user-1");
  });

  it("sends a request from a community's own page to that community, with an email to invite (#146)", async () => {
    state.join.mockReset().mockResolvedValue({ status: "requested" });
    const communityToken = "t".repeat(32);
    expect(await (await POST(req({ ...input, communityToken, email: "A@Example.com" }))).json()).toEqual({ status: "requested" });
    expect(state.join).toHaveBeenCalledWith({ ...input, unit: null, communityToken, email: "a@example.com" });
    expect((await POST(req({ ...input, communityToken }))).status).toBe(400);
    expect((await POST(req({ ...input, communityToken: "c1", email: "a@example.com" }))).status).toBe(400);
    expect(state.join).toHaveBeenCalledTimes(1);
    expect(state.submit).not.toHaveBeenCalled();
  });

  it("is rate limited before anything is read", async () => {
    state.guard.mockResolvedValue({ status: 429, error: "Slow down", retryAfterSeconds: 5 });
    const response = await POST(req(input));
    expect(response.status).toBe(429);
    expect(state.submit).not.toHaveBeenCalled();
  });

  it.each([{ ...input, postalCode: "x" }, { ...input, fullName: "Jo Smith" }, { ...input, communityId: "c1" }])("rejects %j", async (body) => {
    expect((await POST(req(body))).status).toBe(400);
    expect(state.submit).not.toHaveBeenCalled();
  });

  it("does not leak the address when saving fails", async () => {
    state.submit.mockRejectedValue(new Error("12 Oak St Irvine"));
    const response = await POST(req(input));
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toMatch(/Oak/);
  });
});
