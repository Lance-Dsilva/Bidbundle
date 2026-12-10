// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HoaManagerWorkspace, type ManagerServiceTemplate } from "@/components/hoa/HoaManagerWorkspace";
import { RateCardForm } from "@/components/provider/ProviderMarketplaceFeed";
import type { BidSummary, HoaManagerDashboard, HoaRequestSummary, ProviderFeedItem } from "@/lib/hoa-types";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { templateDisplay } from "@/lib/service-templates/display";
import { bidSubmitSchema, hoaRequestCreateSchema } from "@/lib/validation/hoa";

const state = vi.hoisted(() => ({ fetch: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: state.refresh }) }));
vi.mock("@/components/hoa/ProviderPolicyEditor", () => ({ ProviderPolicyEditor: () => null }));
beforeEach(() => {
  state.fetch.mockReset().mockResolvedValue({ ok: true, json: async () => ({}) }); vi.stubGlobal("fetch", state.fetch);
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: function (this: HTMLDialogElement) { this.setAttribute("open", ""); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value: function (this: HTMLDialogElement) { this.removeAttribute("open"); } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const pool = templateDisplay(getServiceTemplate("pool_care")!);
const templates: ManagerServiceTemplate[] = [{ ...pool, category: "pool_care" }];
function dashboard(requests: HoaRequestSummary[] = [], bids: BidSummary[] = []): HoaManagerDashboard {
  return { communities: [{ id: "hoa-1", name: "Owned HOA", profile: null, activeMemberCount: 2, units: [], invitations: [], requests, bidsByRequest: bids.length ? { "request-1": bids } : {}, agreements: [], occurrencesByAgreement: {}, surveys: [] }] } as HoaManagerDashboard;
}
const change = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
function choosePoolOptional() {
  change("Request title", "Pool care for Willow Creek");
  const category = screen.getByRole("combobox", { name: "Service category" });
  fireEvent.change(category, { target: { value: (within(category).getByRole("option", { name: "Pool care" }) as HTMLOptionElement).value } });
  change("Request type", "optional_group");
  change("Scope shown to residents and providers", "Weekly pool care for every home that joins.");
}

describe("manager: standard service requests (#122)", () => {
  it("keeps service templates available in the AI-selected community and filtered workspace", () => {
    const own = dashboard().communities[0];
    const other = { ...own, id: "hoa-other", name: "Other HOA" };
    render(<HoaManagerWorkspace dashboard={{ communities: [other, own] }} communityId={own.id} status="open" serviceTemplates={templates} />);
    expect(screen.getByText("Owned HOA")).toBeInTheDocument();
    expect(screen.queryByText("Other HOA")).not.toBeInTheDocument();
    expect(document.getElementById("ai-hoa-requests-hoa-1-open")).not.toBeNull();
    choosePoolOptional();
    expect(screen.getByLabelText(/Use Bundleen’s standard Weekly pool care/)).toBeInTheDocument();
  });

  it("offers the standard service only when templates are enabled", () => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />);
    choosePoolOptional();
    expect(screen.queryByLabelText(/Use Bundleen’s standard Weekly pool care/)).not.toBeInTheDocument();
  });

  it("sends only the template key, shows what it covers and hides enrollment fields", async () => {
    render(<HoaManagerWorkspace dashboard={dashboard()} serviceTemplates={templates} />);
    choosePoolOptional();
    fireEvent.click(screen.getByLabelText(/Use Bundleen’s standard Weekly pool care/));
    expect(screen.getByText("Weekly pool care · Weekly, year-round")).toBeInTheDocument();
    expect(screen.getByText("All chemicals included")).toBeInTheDocument();
    expect(screen.getByText("Equipment repair")).toBeInTheDocument();
    expect(screen.queryByLabelText("Enrollment deadline")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Minimum homes")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("How many visits")).not.toBeInTheDocument();
    change("Bidding deadline", "2027-02-01T12:00");
    fireEvent.submit(screen.getByLabelText("Request title").closest("form")!);
    await waitFor(() => expect(state.fetch).toHaveBeenCalledTimes(1));
    const body = JSON.parse(state.fetch.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ kind: "optional_group", category: "pool_care", serviceTemplateKey: "pool_care", totalOccurrences: 1, biddingClosesAt: new Date("2027-02-01T12:00").toISOString() });
    expect(body).not.toHaveProperty("poolTemplate");
    expect(body).not.toHaveProperty("enrollmentClosesAt");
    expect(hoaRequestCreateSchema.safeParse(body).success).toBe(true);
  });

  it("keeps the plain optional flow unchanged when the standard service is not chosen", async () => {
    render(<HoaManagerWorkspace dashboard={dashboard()} serviceTemplates={templates} />);
    choosePoolOptional();
    expect(screen.getByLabelText(/Use Bundleen’s standard Weekly pool care/)).not.toBeChecked();
    expect(screen.getByLabelText("Enrollment deadline")).toBeInTheDocument();
    change("Enrollment deadline", "2027-01-25T12:00");
    change("Minimum homes", "3");
    fireEvent.submit(screen.getByLabelText("Request title").closest("form")!);
    await waitFor(() => expect(state.fetch).toHaveBeenCalledTimes(1));
    const body = JSON.parse(state.fetch.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ kind: "optional_group", enrollmentClosesAt: new Date("2027-01-25T12:00").toISOString(), minHomes: 3 });
    expect(body).not.toHaveProperty("serviceTemplateKey");
  });

  it("brings back the v1 pool fields when the standard service is unticked, and resets it on a category change", () => {
    render(<HoaManagerWorkspace dashboard={dashboard()} serviceTemplates={templates} />);
    choosePoolOptional();
    const box = screen.getByLabelText(/Use Bundleen’s standard Weekly pool care/);
    fireEvent.click(box);
    expect(screen.queryByLabelText(/pool bidding template/i)).not.toBeInTheDocument();
    expect(screen.getByText("Notes for residents and providers")).toBeInTheDocument();
    fireEvent.click(box);
    expect(screen.getByLabelText("Enrollment deadline")).toBeInTheDocument();
    expect(screen.getByText("Scope shown to residents and providers")).toBeInTheDocument();
    fireEvent.click(box);
    const category = screen.getByRole("combobox", { name: "Service category" });
    fireEvent.change(category, { target: { value: (within(category).getByRole("option", { name: "Landscaping" }) as HTMLOptionElement).value } });
    fireEvent.change(category, { target: { value: (within(category).getByRole("option", { name: "Pool care" }) as HTMLOptionElement).value } });
    expect(screen.getByLabelText(/Use Bundleen’s standard Weekly pool care/)).not.toBeChecked();
  });

  const rateCardBid: BidSummary = {
    id: "bid-a", requestId: "request-1", providerUserId: "provider-a", providerName: "Fixture Provider A", providerCompany: null, providerVerified: true,
    status: "submitted", amountCents: 17_000, currency: "usd", pricingBasis: "rate_card", perHomeCents: 17_000, homeCount: 0, totalOccurrences: 1,
    proposedStartDate: null, estimatedDurationLabel: null, scope: pool.scope.join("; "), exclusions: null, cadenceLabel: pool.cadenceLabel,
    validUntil: "2099-12-31T12:00:00.000Z", version: 2, submittedAt: "2026-12-08T00:00:00Z", providerYearsInBusiness: null, providerRating: null, providerReviewCount: 0, revisions: [],
    rateCardSummary: { priceUnit: "per_home_per_month", tiers: [{ label: "3–5 homes", cents: 17_000 }, { label: "20+ homes", cents: 11_500 }], options: [{ label: "Pool size: Large", cents: 2_500 }] },
    rateCard: { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } },
  } as BidSummary;
  const templateRequest = {
    id: "request-1", communityId: "hoa-1", title: "Pool care", category: "pool_care", description: "Weekly", kind: "optional_group", recurrenceLabel: pool.cadenceLabel,
    recurrenceIntervalDays: null, totalOccurrences: 1, status: "open_for_bids", opensAt: null, enrollmentClosesAt: null, biddingClosesAt: "2099-12-01T00:00:00Z", startDate: null,
    minHomes: null, maxHomes: null, participantsLockedAt: "2026-12-08T00:00:00Z", awardedAt: null, joinedCount: 0, declinedCount: 0, bidCount: 1, viewerResponse: null,
    createdAt: "2026-12-08T00:00:00Z", serviceTemplateKey: "pool_care", serviceTemplate: pool,
  } as HoaRequestSummary;

  it("lets the manager award a rate card and explains that residents join next", async () => {
    render(<HoaManagerWorkspace dashboard={dashboard([templateRequest], [rateCardBid])} serviceTemplates={templates} />);
    expect(screen.getByText(/Standard service · Weekly pool care · Weekly, year-round/)).toBeInTheDocument();
    expect(screen.getByText("Provider’s rate card (per home per month)")).toBeInTheDocument();
    expect(screen.queryByText(/legacy/i)).not.toBeInTheDocument();
    const award = screen.getByRole("button", { name: "Accept bid" });
    expect(award).toBeEnabled();
    fireEvent.click(award);
    expect(await screen.findByText(/Each home pays this provider’s price for the current group size, plus any options and Bundleen’s fee/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Award provider" }));
    await waitFor(() => expect(state.fetch).toHaveBeenCalled());
    const [url, init] = state.fetch.mock.calls.at(-1)!;
    expect(url).toBe("/api/hoa/requests/request-1/award");
    expect(JSON.parse(init.body as string)).toEqual({ bidId: "bid-a", expectedBidVersion: 2 });
    expect(await screen.findByText("Provider chosen — residents can join next.")).toBeInTheDocument();
  });

  it("blocks the award if the rate card changed after the dialog opened", async () => {
    const { rerender } = render(<HoaManagerWorkspace dashboard={dashboard([templateRequest], [rateCardBid])} serviceTemplates={templates} />);
    fireEvent.click(screen.getByRole("button", { name: "Accept bid" }));
    expect(await screen.findByRole("button", { name: "Award provider" })).toBeEnabled();
    const revised = { ...rateCardBid, rateCard: { ...rateCardBid.rateCard!, adjustmentCents: { pool_size: { large: 9_900 }, spa: { yes: 1_500 } } } } as BidSummary;
    rerender(<HoaManagerWorkspace dashboard={dashboard([templateRequest], [revised])} serviceTemplates={templates} />);
    expect(screen.getByRole("button", { name: "Award provider" })).toBeDisabled();
  });
});

describe("provider: rate card form (#122)", () => {
  const item = (myBid: BidSummary | null = null) => ({
    requestId: "request-1", context: "hoa", communityName: "Synthetic HOA", locality: null, region: null, title: "Pool care", category: "pool_care", kind: "optional_group",
    description: "Weekly", recurrenceLabel: pool.cadenceLabel, totalOccurrences: 1, homeCount: 0, approximateDistanceMi: null, budgetMinCents: null, budgetMaxCents: null,
    startDate: null, biddingClosesAt: "2099-12-31T00:00:00Z", myBid, serviceTemplate: pool,
  }) as ProviderFeedItem;
  function fill(prices: Record<string, string>) {
    for (const [label, value] of Object.entries(prices)) fireEvent.change(screen.getByLabelText(new RegExp(`^${label.replace(/[+]/g, "\\+")}`)), { target: { value } });
    fireEvent.change(screen.getByLabelText(/Prices valid until/), { target: { value: "2099-01-31T12:00" } });
  }
  const goodPrices = { "3–5 homes": "170", "6–9 homes": "155", "10–19 homes": "135", "20+ homes": "115", "Pool size: Large": "25", "Attached spa: Yes": "15" };

  it("submits one price per group size and per option, with the template's scope for reference", () => {
    const onSubmit = vi.fn();
    render(<RateCardForm item={item()} disabled={false} onSubmit={onSubmit} />);
    expect(screen.getByText("Weekly pool care: your rate card")).toBeInTheDocument();
    expect(screen.getByText("All chemicals included")).toBeInTheDocument();
    fill(goodPrices);
    fireEvent.submit(screen.getByRole("button", { name: "Submit rate card" }).closest("form")!);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const body = onSubmit.mock.calls[0][0];
    expect(body).toMatchObject({
      pricingBasis: "rate_card",
      rateCard: { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } },
    });
    expect(body).not.toHaveProperty("scope");
    expect(bidSubmitSchema.safeParse(body).success).toBe(true);
  });

  it("refuses a price that rises for a larger group", () => {
    const onSubmit = vi.fn();
    render(<RateCardForm item={item()} disabled={false} onSubmit={onSubmit} />);
    fill({ ...goodPrices, "10–19 homes": "160" });
    fireEvent.submit(screen.getByRole("button", { name: "Submit rate card" }).closest("form")!);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("A larger group can’t cost more per home");
    expect(screen.getByLabelText(/^10–19 homes/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/^10–19 homes/)).toHaveFocus();
  });

  it("refuses a missing option price", () => {
    const onSubmit = vi.fn();
    render(<RateCardForm item={item()} disabled={false} onSubmit={onSubmit} />);
    fill({ ...goodPrices, "Attached spa: Yes": "" });
    fireEvent.submit(screen.getByRole("button", { name: "Submit rate card" }).closest("form")!);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Attached spa: Yes");
    expect(screen.getByLabelText(/^Attached spa: Yes/)).toHaveFocus();
  });

  it("prefills a revision with the current card and sends the version it was read at", () => {
    const onSubmit = vi.fn();
    const myBid = { id: "bid-a", version: 3, status: "submitted", pricingBasis: "rate_card", validUntil: "2099-01-31T20:00:00.000Z", proposedStartDate: null,
      rateCard: { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } } } as unknown as BidSummary;
    render(<RateCardForm item={item(myBid)} disabled={false} onSubmit={onSubmit} />);
    expect(screen.getByLabelText(/^3–5 homes/)).toHaveValue("170.00");
    fireEvent.submit(screen.getByRole("button", { name: "Update rate card" }).closest("form")!);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ expectedBidVersion: 3, rateCard: myBid.rateCard });
  });
});
