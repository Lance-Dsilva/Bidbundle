// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgreementSummary, HoaRequestSummary } from "@/lib/hoa-types";
import { groupResidentServices, homesSignedUpLabel } from "@/lib/resident-services";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/components/vendors/VendorReferralForm", () => ({ VendorReferralForm: () => null }));
import { ResidentHoaWorkspace } from "@/components/hoa/ResidentHoaWorkspace";

function request(overrides: Partial<HoaRequestSummary> = {}): HoaRequestSummary {
  return { id: "r", communityId: "c", title: "Pool care", category: "pool_care", description: "Weekly pool care", kind: "optional_group", recurrenceLabel: null, recurrenceIntervalDays: null, totalOccurrences: 4, status: "collecting_interest", opensAt: null, enrollmentClosesAt: null, biddingClosesAt: null, startDate: null, minHomes: 3, maxHomes: null, participantsLockedAt: null, awardedAt: null, joinedCount: 2, declinedCount: 0, bidCount: 0, viewerResponse: null, createdAt: "2026-11-01T00:00:00Z", ...overrides };
}
const agreement = (requestId: string, status: AgreementSummary["status"]) => ({ requestId, status });

describe("groupResidentServices (#126)", () => {
  it("puts running services in Active, open ones in Gathering and finished ones in Past", () => {
    const groups = groupResidentServices([
      request({ id: "collecting" }),
      request({ id: "bidding", status: "open_for_bids" }),
      request({ id: "awarded-running", status: "awarded", category: "gardener" }),
      request({ id: "awarded-waiting", status: "awarded" }),
      request({ id: "in-progress", status: "in_progress" }),
      request({ id: "done", status: "completed", category: "pest_control" }),
      request({ id: "cancelled", status: "cancelled" }),
    ], [agreement("awarded-running", "active"), agreement("done", "completed")]);
    expect(groups.active.map((r) => r.id).sort()).toEqual(["awarded-running", "in-progress"]);
    expect(groups.gathering.map((r) => r.id).sort()).toEqual(["awarded-waiting", "bidding", "collecting"]);
    expect(groups.past.map((r) => r.id).sort()).toEqual(["cancelled", "done"]);
  });

  it("lists joined services first, then newest", () => {
    const groups = groupResidentServices([
      request({ id: "old", createdAt: "2026-01-01T00:00:00Z" }),
      request({ id: "new", createdAt: "2026-11-20T00:00:00Z" }),
      request({ id: "joined-old", createdAt: "2025-06-01T00:00:00Z", viewerResponse: "joined" }),
      request({ id: "declined", createdAt: "2026-11-25T00:00:00Z", viewerResponse: "declined" }),
    ], []);
    expect(groups.gathering.map((r) => r.id)).toEqual(["joined-old", "declined", "new", "old"]);
  });

  it("marks only live services as offered, by template key first", () => {
    const groups = groupResidentServices([
      request({ id: "a", category: "cleaning", serviceTemplateKey: "pest_control" }),
      request({ id: "b", category: "gardener", status: "cancelled" }),
    ], []);
    expect(groups.offeredServiceKeys).toEqual(["pest_control"]);
  });

  it("labels homes against the minimum when one is set", () => {
    expect(homesSignedUpLabel({ joinedCount: 2, minHomes: 3 })).toBe("2 of 3 homes signed up");
    expect(homesSignedUpLabel({ joinedCount: 1, minHomes: null })).toBe("1 home signed up");
    expect(homesSignedUpLabel({ joinedCount: 0, minHomes: null })).toBe("0 homes signed up");
    expect(homesSignedUpLabel({ joinedCount: 1, minHomes: 1 })).toBe("1 of 1 home signed up");
  });
});

describe("Services in [HOA name] on the resident community page (#126)", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(new Response(JSON.stringify({ services: [
      { key: "pest_control", name: "Pest & mosquito control", interested: false },
      { key: "pet_waste", name: "Pet waste removal", interested: true },
    ] }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  function show(requests: HoaRequestSummary[], agreements: AgreementSummary[] = []) {
    return render(<ResidentHoaWorkspace hub={{ communities: [{ id: "c", name: "Willow Terrace", unitId: "u", unitLabel: "12", residency: "own" as const, requests, bidsByRequest: {}, agreements, myVisits: [], surveys: [] }] }} />);
  }

  it("shows Active, Gathering and Coming soon, with the homes count and no duplicate service", async () => {
    show([
      request({ id: "pool", title: "Pool service for the season", status: "in_progress", joinedCount: 6 }),
      request({ id: "pest", title: "Quarterly pest control", category: "pest_control", joinedCount: 2, minHomes: 3 }),
    ]);
    expect(screen.getByRole("heading", { name: "Services in Willow Terrace" })).toBeInTheDocument();
    const active = within(screen.getByRole("region", { name: "Active" }));
    expect(active.getByText("Pool service for the season")).toBeInTheDocument();
    const gathering = within(screen.getByRole("region", { name: "Gathering" }));
    expect(gathering.getByText("Quarterly pest control")).toBeInTheDocument();
    expect(gathering.getByText("2 of 3 homes signed up")).toBeInTheDocument();
    expect(await screen.findByText("Pet waste removal")).toBeInTheDocument();
    // Pest control is already gathering here, so it is not also listed as coming soon.
    expect(screen.queryByText("Pest & mosquito control")).not.toBeInTheDocument();
    expect(screen.queryByText("Community service requests")).not.toBeInTheDocument();
  });

  it("puts the service the resident joined first and hides finished requests under Past", async () => {
    show([
      request({ id: "first", title: "Newer gardener", category: "gardener", createdAt: "2026-11-20T00:00:00Z" }),
      request({ id: "mine", title: "My pool care", viewerResponse: "joined", createdAt: "2026-10-01T00:00:00Z" }),
      request({ id: "old", title: "Old cleanup", status: "completed" }),
    ]);
    const gathering = within(screen.getByRole("region", { name: "Gathering" }));
    expect(gathering.getAllByRole("article").map((card) => within(card).getAllByRole("heading")[0].textContent)).toEqual(["My pool care", "Newer gardener"]);
    expect(within(screen.getByRole("region", { name: "Active" })).getByText("No service is running here yet.")).toBeInTheDocument();
    const past = screen.getByText("Past requests (1)").closest("details")!;
    expect(past).not.toHaveAttribute("open");
    expect(within(past).getByText("Old cleanup")).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  });

  it("shows Coming soon once for a resident in two HOAs, since interest is per account", async () => {
    render(<ResidentHoaWorkspace hub={{ communities: [
      { id: "a", name: "Willow Terrace", unitId: "u", unitLabel: "12", residency: "own" as const, requests: [], bidsByRequest: {}, agreements: [], myVisits: [], surveys: [] },
      { id: "b", name: "Cedar Court", unitId: "v", unitLabel: "3", residency: "own" as const, requests: [], bidsByRequest: {}, agreements: [], myVisits: [], surveys: [] },
    ] }} />);
    expect(await screen.findByText("Pet waste removal")).toBeInTheDocument();
    expect(screen.getAllByRole("region", { name: "Coming soon" })).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("says Coming soon could not load instead of claiming nothing is coming", async () => {
    fetchMock.mockReset().mockRejectedValue(new Error("offline"));
    show([]);
    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
    expect(screen.queryByText("Nothing else is coming soon yet.")).not.toBeInTheDocument();
  });
});
