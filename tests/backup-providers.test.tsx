// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextResponse } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** #141: an admin moves a service's homes to a backup provider. */
const m = vi.hoisted(() => ({ allowed: true, replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/lib/server/db", () => ({ db: {} }));
vi.mock("@/lib/server/admin-api", async (original) => ({ ...(await original<object>()), requireAdminMutation: async () => (m.allowed ? { ok: true, user: { id: "admin-1" } } : { ok: false, response: NextResponse.json({ error: "Not allowed." }, { status: 403 }) }) }));
vi.mock("@/lib/server/service-replacement", async (original) => ({ ...(await original<object>()), replaceProvider: m.replace }));
import { POST } from "@/app/api/admin/service-replacements/route";
import { BackupProviderList } from "@/components/admin/BackupProviderList";
import { rateCardNotHigher, type ReplaceableService } from "@/lib/server/service-replacement";
import type { RateCard } from "@/lib/service-templates/schema";

const service: ReplaceableService = {
  agreementId: "old", service: "Pool care", community: "Oak HOA", provider: "Old Pools", providerEmail: "old@example.invalid", homes: 5, endsOn: null, replacement: null,
  candidates: [
    { agreementId: "new", provider: "New Pools", status: "ready", startDate: "2027-03-15" },
    { agreementId: "dear", provider: "Dear Pools", status: "costs_more", startDate: null },
  ],
};
const input = { fromAgreementId: "old", toAgreementId: "new", expectedStartDate: "2027-03-15" };
const post = (body: unknown) => POST(new Request("https://bundleen.test/x", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
beforeEach(() => { vi.clearAllMocks(); m.allowed = true; m.replace.mockResolvedValue({ startDate: "2027-03-15", homes: 5, already: false }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("asks for a second click, then moves the homes on the date shown", async () => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ homes: 5 }));
  vi.stubGlobal("fetch", fetch);
  render(<BackupProviderList services={[service]} />);
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.getByText("Costs more for some homes, so it can’t take over.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Change provider on Monday, March 15" }));
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Yes, change provider" }));
  expect((await screen.findByRole("status")).textContent).toContain("5 homes asked to accept New Pools");
  expect(JSON.parse(fetch.mock.calls[0][1].body as string)).toEqual(input);
});

it("lets only an admin with a valid request move homes", async () => {
  expect((await post(input)).status).toBe(200);
  expect(m.replace).toHaveBeenCalledWith("admin-1", input);
  expect((await post({ ...input, expectedStartDate: "soon" })).status).toBe(400);
  m.allowed = false;
  expect((await post(input)).status).toBe(403);
  expect(m.replace).toHaveBeenCalledTimes(1);
});

it("accepts a rate card only when no tier and no extra costs more", () => {
  const card = (first: number, extras: Record<string, Record<string, number>>) => ({ serviceKey: "pool_care", tierCents: { "3_5": first, "6_9": 90, "10_19": 80, "20_plus": 70 }, adjustmentCents: extras }) as RateCard;
  const old = card(100, { spa: { yes: 15 } });
  expect(rateCardNotHigher(card(100, { spa: { yes: 15 } }), old)).toBe(true);
  expect(rateCardNotHigher(card(95, {}), old)).toBe(true);
  expect(rateCardNotHigher(card(101, { spa: { yes: 15 } }), old)).toBe(false);
  expect(rateCardNotHigher(card(95, { spa: { yes: 16 } }), old)).toBe(false);
  expect(rateCardNotHigher(card(95, { spa: { yes: 15 }, pool_size: { large: 1 } }), old)).toBe(false);
  expect(rateCardNotHigher(card(95, {}), card(100, { spa: { yes: -5 } }))).toBe(false);
});
