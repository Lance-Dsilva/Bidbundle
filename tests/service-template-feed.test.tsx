// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ProviderMarketplaceFeed } from "@/components/provider/ProviderMarketplaceFeed";
import type { BidSummary, ProviderFeedItem, ProviderHoaWorkspace } from "@/lib/hoa-types";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { templateDisplay } from "@/lib/service-templates/display";

const state = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/lib/api", () => ({ apiFetch: state.api }));
beforeEach(() => state.api.mockReset());
afterEach(cleanup);

const pool = templateDisplay(getServiceTemplate("pool_care")!);
const ownRateCard = {
  id: "bid-a", requestId: "request-1", providerUserId: "provider", providerName: "Provider", providerCompany: null, providerVerified: true, status: "submitted",
  amountCents: 17_000, currency: "usd", pricingBasis: "rate_card", perHomeCents: 17_000, homeCount: 0, totalOccurrences: 1, proposedStartDate: null,
  estimatedDurationLabel: null, scope: pool.scope.join("; "), exclusions: null, cadenceLabel: pool.cadenceLabel, validUntil: "2099-12-31T12:00:00.000Z", version: 1,
  submittedAt: "2026-12-08T00:00:00Z", providerYearsInBusiness: null, providerRating: null, providerReviewCount: 0, revisions: [],
  rateCard: { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } },
  rateCardSummary: { priceUnit: "per_home_per_month", tiers: [{ label: "3–5 homes", cents: 17_000 }], options: [] },
} as BidSummary;
function workspace(myBid: BidSummary | null): ProviderHoaWorkspace {
  const feed = [{
    requestId: "request-1", context: "hoa", communityName: "Willow Creek HOA", locality: "Irvine", region: "CA", title: "Weekly pool care", category: "pool_care",
    kind: "optional_group", description: "Notes from the manager", recurrenceLabel: pool.cadenceLabel, totalOccurrences: 1, homeCount: 0, approximateDistanceMi: 3,
    budgetMinCents: null, budgetMaxCents: null, startDate: null, biddingClosesAt: "2099-12-31T00:00:00Z", myBid, serviceTemplate: pool, poolTemplate: null,
  }] as ProviderFeedItem[];
  return { eligible: true, ineligibleReason: null, serviceAreas: [], categories: ["pool_care"], feed, bids: myBid ? [myBid] : [], agreements: [], occurrencesByAgreement: {} } as ProviderHoaWorkspace;
}
async function load(myBid: BidSummary | null = null) {
  state.api.mockResolvedValueOnce({ workspace: workspace(myBid) });
  render(<ProviderMarketplaceFeed />);
  return (await screen.findByRole("heading", { name: "Weekly pool care" })).closest("article")!;
}

it("describes a standard service instead of placeholder homes, budget and visit counts", async () => {
  const card = await load();
  expect(within(card).getByText("Weekly pool care · Weekly, year-round")).toBeInTheDocument();
  expect(within(card).getByText("Residents join after a provider is chosen")).toBeInTheDocument();
  expect(within(card).queryByText("Visits per home")).not.toBeInTheDocument();
  expect(within(card).queryByText("Budget")).not.toBeInTheDocument();
});

it("opens the rate card form, never the whole-job or v1 pool form", async () => {
  const card = await load();
  fireEvent.click(within(card).getByRole("button", { name: "Submit bid" }));
  expect(within(card).getByText("Weekly pool care: your rate card")).toBeInTheDocument();
  expect(within(card).queryByLabelText(/whole-job total/i)).not.toBeInTheDocument();
  expect(within(card).queryByText("Pool-cleaning bid")).not.toBeInTheDocument();
});

it("says what the group prices are for, so extras are not counted twice (#128)", async () => {
  const card = await load();
  fireEvent.click(within(card).getByRole("button", { name: "Submit bid" }));
  const note = within(card).getByText(/Group prices are for a home with:/);
  expect(note.textContent).toBe("Group prices are for a home with: Pool size: Standard · Attached spa: No. Each extra below is added on top, per home per month.");
});

it("shows the provider's own rate card without a legacy-pricing notice", async () => {
  const card = await load(ownRateCard);
  expect(within(card).getByText("Provider’s rate card (per home per month)")).toBeInTheDocument();
  expect(within(card).queryByText(/legacy|no longer accepted/i)).not.toBeInTheDocument();
});
