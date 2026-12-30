// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** #119: admins see every rate card by service and area. */
const m = vi.hoisted(() => ({ bids: vi.fn(), role: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: { serviceBid: { findMany: m.bids } } }));
vi.mock("@/lib/server/auth", () => ({ requireRole: m.role }));
import Page from "@/app/app/admin/rate-cards/page";
import { listRateCards } from "@/lib/server/rate-cards-admin";
import { templateHash } from "@/lib/server/service-template-requests";
import { getServiceTemplate } from "@/lib/service-templates/catalog";

const pool = getServiceTemplate("pool_care")!;
const now = new Date("2027-01-10T00:00:00Z");
function bid(id: string, first: number, change: Record<string, unknown> = {}) {
  return { id, status: "submitted", submittedAt: now, validUntil: new Date("2099-01-01"), provider: { fullName: "Pat Doe", providerProfile: { companyName: `${id} Pools` } },
    rateCards: [{ rateCard: { serviceKey: "pool_care", tierCents: { "3_5": first, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } } }],
    request: { serviceTemplateKey: "pool_care", serviceTemplateSnapshot: structuredClone(pool), serviceTemplateHash: templateHash(pool), community: { name: "Oak HOA", hoaProfile: { locality: "Irvine", region: "CA", postalCode: "92602" } } }, ...change };
}
beforeEach(() => { vi.resetAllMocks(); m.bids.mockResolvedValue([]); });
afterEach(cleanup);

it("lists each rate card by service and area, cheapest first, with its status", async () => {
  const irvine = bid("a", 17_000).request;
  m.bids.mockResolvedValue([bid("dear", 19_000, { status: "rejected" }), bid("cheap", 17_000, { status: "accepted" }), bid("late", 18_000, { validUntil: new Date("2027-01-01") }),
    bid("anaheim", 20_000, { request: { ...irvine, community: { name: "Elm HOA", hoaProfile: { locality: "Anaheim", region: "CA", postalCode: "92801" } } } })]);
  const { rows, truncated } = await listRateCards(now);
  expect(rows.map((row) => [row.provider, row.area, row.status])).toEqual([
    ["anaheim Pools", "Anaheim, CA 92801", "waiting"], ["cheap Pools", "Irvine, CA 92602", "chosen"], ["late Pools", "Irvine, CA 92602", "expired"], ["dear Pools", "Irvine, CA 92602", "not_chosen"]]);
  expect(truncated).toBe(false);
});

it("leaves out a card whose stored service needs review", async () => {
  m.bids.mockResolvedValue([bid("bad", 17_000, { request: { ...bid("x", 1).request, serviceTemplateHash: "changed" } })]);
  expect((await listRateCards(now)).rows).toEqual([]);
});

it("shows the prices to admins only", async () => {
  m.bids.mockResolvedValue([bid("one", 17_000)]);
  render(await Page());
  expect(m.role).toHaveBeenCalledWith(["admin"], "/app/admin/rate-cards");
  const row = screen.getByRole("row", { name: /one Pools/ });
  expect(within(row).getByText("3–5 homes: $170.00")).toBeTruthy();
  expect(within(row).getByText(/\+\$25\.00/)).toBeTruthy();
  m.role.mockRejectedValue(new Error("redirect"));
  await expect(Page()).rejects.toThrow("redirect");
});

it("says when there are none", async () => {
  render(await Page());
  expect(screen.getByText("No provider has submitted a rate card yet.")).toBeTruthy();
});
