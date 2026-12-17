import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ guard: vi.fn(), lookup: vi.fn() }));
vi.mock("@/lib/server/instant-prices", () => ({ instantPricesForAddress: state.lookup }));
vi.mock("@/lib/server/community-interest-guard", async (original) => ({ ...await original<typeof import("@/lib/server/community-interest-guard")>(), guardInstantPrices: state.guard }));

import { POST } from "@/app/api/instant-prices/route";

const input = { addressLine1: "12 Oak St", postalCode: "92618" };
const req = (body: unknown) => new Request("https://bundleen.test/api/instant-prices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

beforeEach(() => {
  state.guard.mockReset().mockResolvedValue(null);
  state.lookup.mockReset().mockResolvedValue({ status: "outside" });
});

describe("instant prices route (#117)", () => {
  it("returns the lookup result without caching", async () => {
    const response = await POST(req(input));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "outside" });
    expect(state.lookup).toHaveBeenCalledWith({ ...input, unit: null });
  });

  it("is rate limited before anything is read", async () => {
    state.guard.mockResolvedValue({ status: 429, error: "Slow down", retryAfterSeconds: 5 });
    const response = await POST(req(input));
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("5");
    expect(state.lookup).not.toHaveBeenCalled();
  });

  it.each([{ ...input, postalCode: "x" }, { ...input, communityId: "hoa-1" }, { postalCode: "92618" }])("rejects %j", async (body) => {
    expect((await POST(req(body))).status).toBe(400);
    expect(state.lookup).not.toHaveBeenCalled();
  });

  it("does not leak the address when the lookup fails", async () => {
    state.lookup.mockRejectedValue(new Error("12 Oak St 92618"));
    const response = await POST(req(input));
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toMatch(/Oak/);
  });
});
