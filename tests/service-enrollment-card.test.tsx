// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Its own requests are covered in neighbor-invite.test.tsx.
vi.mock("@/components/sharing/InviteNeighbors", () => ({ InviteNeighbors: () => null }));
import { ServiceEnrollmentCard, type ServiceEnrollmentClientView } from "@/components/hoa/ServiceEnrollmentCard";

const questions = [
  { key: "pool_size", label: "Pool size", kind: "home_detail" as const, answers: [{ key: "standard", label: "Standard" }, { key: "large", label: "Large" }] },
  { key: "spa", label: "Attached spa", kind: "home_detail" as const, answers: [{ key: "no", label: "No" }, { key: "yes", label: "Yes" }] },
];
const quote = (homeCount: number, providerCents: number) => {
  const feeCents = Math.max(200, Math.round(providerCents / 10));
  return {
    homeCount, tierKey: "3_5" as const, tierLabel: "3–5 homes", priceUnit: "per_home_per_month" as const, providerCents, feeCents, totalCents: providerCents + feeCents, visitsPerYear: null as number | null, monthlyEstimateCents: null as number | null,
    lines: [{ kind: "tier" as const, label: "Provider price for 3–5 homes", cents: providerCents }, { kind: "fee" as const, label: "Bundleen fee", cents: feeCents }],
  };
};
const view = (over: Partial<ServiceEnrollmentClientView> = {}): ServiceEnrollmentClientView => ({
  requestId: "r1", seller: { name: "Sparkle Pools", license: "license 123 (CA)" }, termsVersion: "v1", questions, homesJoined: 3, joined: false, joinedByYou: false, joinedAt: null, answers: null,
  quote: quote(4, 17_000), quotedAnswers: { pool_size: "standard", spa: "no" }, tiers: [], savedHomeDetails: {}, answerPrices: {}, baseAnswers: { pool_size: "standard", spa: "no" }, ...over,
});
const ok = (enrollment: ServiceEnrollmentClientView) => new Response(JSON.stringify({ enrollment }), { status: 200 });
const fail = (status: number, error: string) => new Response(JSON.stringify({ error }), { status });
const fetchMock = vi.fn();
const large = { pool_size: "large", spa: "no" };

beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

// Clicking the first of two answers prices the half-answered form (the rest at base).
const preview = () => ok(view({ quotedAnswers: { pool_size: "large", spa: "no" } }));

async function answerLarge() {
  fireEvent.click(await screen.findByLabelText("Large"));
  fireEvent.click(screen.getByLabelText("No"));
}

describe("ServiceEnrollmentCard (#122 part 2)", () => {
  it("asks the questions before showing a price, and says nothing is charged", async () => {
    fetchMock.mockResolvedValueOnce(ok(view()));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect(await screen.findByText("Answer the questions to see your price.")).toBeTruthy();
    expect(screen.getByText("Nothing is charged now. You can leave any time.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Join" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("quotes the answers with the fee on top and joins at that exact price", async () => {
    fetchMock
      .mockResolvedValueOnce(ok(view()))
      .mockResolvedValueOnce(preview())
      .mockResolvedValueOnce(ok(view({ answers: null, quote: quote(4, 19_500), quotedAnswers: large })))
      .mockResolvedValueOnce(ok(view({ joined: true, joinedByYou: true, homesJoined: 4, answers: large, quote: quote(4, 19_500), quotedAnswers: large })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    await answerLarge();
    const breakdown = await screen.findByRole("list", { name: "Price breakdown" });
    expect(breakdown.textContent).toContain("Provider price for 3–5 homes$195.00");
    expect(breakdown.textContent).toContain("Bundleen fee+ $19.50");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ action: "quote", answers: { pool_size: "large", spa: "no" } });
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ action: "quote", answers: large });
    expect(screen.getByText(/^Sold by Sparkle Pools/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Join at $214.50" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /I accept the service contract with Sparkle Pools/ }));
    fireEvent.click(screen.getByRole("button", { name: "Join at $214.50" }));
    expect(await screen.findByText("You joined. Nothing is charged now.")).toBeTruthy();
    expect(fetchMock.mock.calls[3][0]).toBe("/api/hoa/requests/r1/service-enrollment");
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toEqual({ action: "join", answers: large, expectedTotalCents: 21_450, acceptedTermsVersion: "v1", acceptedSeller: "Sparkle Pools" });
    expect(screen.getByRole("button", { name: "Leave this service" })).toBeTruthy();
  });

  it("pauses after a confirmation and resumes with one click (#131)", async () => {
    const billing = (paused: boolean | null) => ({ state: "active" as const, firstServiceDate: "2027-02-05", startDate: "2027-02-05", endDate: null, homesReady: 3, prices: [], paused, offer: null });
    const joined = (paused: boolean | null) => ok(view({ joined: true, joinedByYou: true, answers: { pool_size: "standard", spa: "no" }, billing: billing(paused) }));
    fetchMock.mockResolvedValueOnce(joined(false)).mockResolvedValueOnce(joined(true)).mockResolvedValueOnce(joined(false));
    const { unmount } = render(<ServiceEnrollmentCard requestId="r1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Pause while away" }));
    expect(screen.getByText(/A visit today or tomorrow still happens/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Yes, pause" }));
    expect(await screen.findByText(/You paused this service/)).toBeTruthy();
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ action: "pause" });
    fireEvent.click(screen.getByRole("button", { name: "Resume service" }));
    expect(await screen.findByRole("button", { name: "Pause while away" })).toBeTruthy();
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ action: "resume" });
    unmount();
    // Without a saved card there is nothing to pause.
    fetchMock.mockResolvedValueOnce(joined(null));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect(await screen.findByRole("button", { name: "Leave this service" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pause while away" })).toBeNull();
  });

  it("says how many more homes lower the price, skipping group sizes that cost the same (#130)", async () => {
    const tier = (minHomes: number, maxHomes: number | null, providerCents: number) => { const { homeCount: _count, ...rest } = quote(minHomes, providerCents); return { ...rest, tierLabel: `${minHomes} homes`, minHomes, maxHomes }; };
    const tiers = [tier(3, 5, 17_000), tier(6, 9, 17_000), tier(10, 19, 15_000), tier(20, null, 11_500)];
    const joined = { joined: true, joinedByYou: true, answers: { pool_size: "standard", spa: "no" }, tiers };
    fetchMock.mockResolvedValueOnce(ok(view({ ...joined, quote: quote(9, 17_000) })));
    const { unmount } = render(<ServiceEnrollmentCard requestId="r1" />);
    expect(await screen.findByText("1 more home would bring your price down to $165.00.")).toBeTruthy();
    unmount();
    fetchMock.mockResolvedValueOnce(ok(view({ ...joined, quote: quote(20, 11_500) })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    await screen.findByRole("button", { name: "Leave this service" });
    expect(screen.queryByText(/bring your price down/)).toBeNull();
  });

  it("never shows a price for other answers while a quote is loading or after it fails", async () => {
    let fail503!: (response: Response) => void;
    fetchMock.mockResolvedValueOnce(ok(view())).mockResolvedValueOnce(preview()).mockReturnValueOnce(new Promise<Response>((resolve) => { fail503 = resolve; }));
    render(<ServiceEnrollmentCard requestId="r1" />);
    await answerLarge();
    // The baseline quote ($187.00) is for a standard pool, not the large one on screen.
    expect(screen.getByText("Updating your price…")).toBeTruthy();
    expect(screen.queryByText(/\$187\.00/)).toBeNull();
    expect((screen.getByRole("button", { name: "Join" }) as HTMLButtonElement).disabled).toBe(true);
    fail503(fail(503, "Prices are temporarily unavailable."));
    expect((await screen.findByRole("alert")).textContent).toBe("Prices are temporarily unavailable.");
    expect(screen.queryByText(/\$187\.00/)).toBeNull();
    expect(screen.getByText("Price unavailable.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Join" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("switches to the home's saved answers when a housemate joined meanwhile", async () => {
    const homes = { pool_size: "standard", spa: "yes" };
    fetchMock
      .mockResolvedValueOnce(ok(view()))
      .mockResolvedValueOnce(preview())
      .mockResolvedValueOnce(ok(view({ joined: true, joinedByYou: false, answers: homes, quote: quote(4, 18_500), quotedAnswers: homes })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    await answerLarge();
    expect(await screen.findByText("Another resident of your home joined. Only they can leave this service.")).toBeTruthy();
    expect((screen.getByLabelText("Standard") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Yes") as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole("list", { name: "Price breakdown" }).textContent).toContain("$185.00");
  });

  it("tells a co-resident their home joined, with no leave button", async () => {
    fetchMock.mockResolvedValueOnce(ok(view({ joined: true, joinedByYou: false, answers: large, quote: quote(4, 19_500), quotedAnswers: large })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect(await screen.findByText("Another resident of your home joined. Only they can leave this service.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Leave this service" })).toBeNull();
  });

  it("explains that service starts with fewer than three homes at the 3–5 price", async () => {
    fetchMock.mockResolvedValueOnce(ok(view({ homesJoined: 1, joined: true, joinedByYou: true, answers: large, quote: quote(1, 19_500), quotedAnswers: large })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect(await screen.findByText("Smaller groups pay the 3–5 homes price too, so you don’t have to wait for more homes.")).toBeTruthy();
    expect(screen.getByText(/1 home has joined/)).toBeTruthy();
  });

  it("shows the new price when it changed before joining", async () => {
    fetchMock
      .mockResolvedValueOnce(ok(view()))
      .mockResolvedValueOnce(preview())
      .mockResolvedValueOnce(ok(view({ quote: quote(4, 19_500), quotedAnswers: large })))
      .mockResolvedValueOnce(fail(409, "The price changed while you were deciding. Review the new price and join again."))
      .mockResolvedValueOnce(ok(view({ homesJoined: 6, quote: { ...quote(7, 18_000), tierKey: "6_9" as const, tierLabel: "6–9 homes" }, quotedAnswers: large })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    await answerLarge();
    const joinButton = await screen.findByRole("button", { name: "Join at $214.50" });
    fireEvent.click(screen.getByRole("checkbox", { name: /I accept the service contract with Sparkle Pools/ }));
    fireEvent.click(joinButton);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Join at $198.00" })).toBeTruthy();
  });

  it("leaves only after a second confirmation", async () => {
    fetchMock
      .mockResolvedValueOnce(ok(view({ joined: true, joinedByYou: true, answers: large, quote: quote(4, 19_500), quotedAnswers: large })))
      .mockResolvedValueOnce(ok(view({ homesJoined: 3, answers: null })))
      .mockResolvedValueOnce(ok(view({ homesJoined: 3, answers: null, quote: quote(4, 19_500), quotedAnswers: large })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Leave this service" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Yes, leave" }));
    expect(await screen.findByText("You left this service.")).toBeTruthy();
    expect(fetchMock.mock.calls[1][1].method).toBe("DELETE");
    // The price shown is for the resident's own answers, not the cheapest ones.
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ action: "quote", answers: large });
    expect(screen.getByRole("button", { name: "Join at $214.50" })).toBeTruthy();
  });

  it("shows why it cannot load", async () => {
    fetchMock.mockResolvedValueOnce(fail(403, "Only active HOA residents can do this."));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect((await screen.findByRole("alert")).textContent).toBe("Only active HOA residents can do this.");
  });
});

describe("ServiceEnrollmentCard (#118)", () => {
  const ladder = [["3_5", "3–5 homes", 23_100], ["6_9", "6–9 homes", 21_450], ["10_19", "10–19 homes", 19_250], ["20_plus", "20+ homes", 17_050]] as const;
  const tiers = ladder.map(([tierKey, tierLabel, totalCents], i) => ({ ...quote(4, 0), tierKey, tierLabel, totalCents, minHomes: [3, 6, 10, 20][i], maxHomes: [5, 9, 19, null][i] }))
    .map(({ homeCount: _h, ...tier }) => tier);
  const saved = { pool_size: "large", spa: "yes" };
  const savedQuote = { ...quote(4, 21_000), lines: [
    { kind: "tier" as const, label: "Provider price for 3–5 homes", cents: 17_000 },
    { kind: "option" as const, label: "Pool size: Large", cents: 2_500 },
    { kind: "option" as const, label: "Attached spa: Yes", cents: 1_500 },
    { kind: "fee" as const, label: "Bundleen fee", cents: 2_100 },
  ] };

  it("starts from the home's saved details and prices them straight away, with every option itemised", async () => {
    fetchMock.mockResolvedValueOnce(ok(view({ savedHomeDetails: saved, quotedAnswers: saved, quote: savedQuote, tiers })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect(await screen.findByRole("button", { name: "Join at $231.00" })).toBeTruthy();
    expect((screen.getByLabelText("Large") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Yes") as HTMLInputElement).checked).toBe(true);
    expect(screen.getAllByText("Saved for your home.")).toHaveLength(2);
    expect(screen.getByRole("group", { name: "Pool size" }).getAttribute("aria-describedby")).toBe(screen.getAllByText("Saved for your home.")[0].id);
    const items = screen.getAllByRole("listitem").filter((item) => item.closest("ul")?.getAttribute("aria-label") === "Price breakdown").map((item) => item.textContent);
    expect(items).toEqual(["Provider price for 3–5 homes$170.00", "Pool size: Large+ $25.00", "Attached spa: Yes+ $15.00", "Bundleen fee+ $21.00"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows the price at every group size and marks the current one", async () => {
    fetchMock.mockResolvedValueOnce(ok(view({ savedHomeDetails: saved, quotedAnswers: saved, quote: savedQuote, tiers })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    const list = await screen.findByRole("list", { name: "Your price at each group size" });
    const rows = [...list.querySelectorAll("li")];
    expect(rows.map((row) => row.textContent)).toEqual(["3–5 homes (now)$231.00", "6–9 homes$214.50", "10–19 homes$192.50", "20+ homes$170.50"]);
    expect(rows.map((row) => row.getAttribute("aria-current"))).toEqual(["true", null, null, null]);
  });

  it("drops the saved note when the resident changes a detail", async () => {
    fetchMock.mockResolvedValueOnce(ok(view({ savedHomeDetails: saved, quotedAnswers: saved, quote: savedQuote, tiers })))
      .mockResolvedValueOnce(ok(view({ savedHomeDetails: saved, quotedAnswers: { pool_size: "standard", spa: "yes" }, quote: quote(4, 18_500), tiers })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    fireEvent.click(await screen.findByLabelText("Standard"));
    expect(screen.getAllByText("Saved for your home.")).toHaveLength(1);
    expect(await screen.findByRole("button", { name: "Join at $203.50" })).toBeTruthy();
  });
});

describe("ServiceEnrollmentCard: per-visit services (#128)", () => {
  it("shows the price per visit and the monthly estimate for the chosen frequency", async () => {
    const perVisit = { ...quote(4, 8_800), priceUnit: "per_home_per_visit" as const, visitsPerYear: 52, monthlyEstimateCents: 41_947 };
    fetchMock.mockResolvedValueOnce(ok(view({ quote: perVisit, quotedAnswers: large, answers: large, joined: true, joinedByYou: true })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect(await screen.findByText("per home per visit, all-in")).toBeTruthy();
    expect(screen.getByText("About $419.47 a month (52 visits a year). You pay only for visits done.")).toBeTruthy();
  });

  it("shows no monthly estimate for a monthly-priced service", async () => {
    fetchMock.mockResolvedValueOnce(ok(view({ quote: quote(4, 19_500), quotedAnswers: large, answers: large, joined: true, joinedByYou: true })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    await screen.findByText("per home per month, all-in");
    expect(screen.queryByText(/a month \(/)).toBeNull();
  });
});

describe("ServiceEnrollmentCard: price next to each answer (#118 follow-up)", () => {
  const prices = {
    pool_size: { standard: { addsCents: 0 }, large: { addsCents: 2_750 } },
    spa: { no: { addsCents: 0 }, yes: { addsCents: 1_650 } },
  };

  it("shows what each option adds, all-in, and nothing on the base answer", async () => {
    fetchMock.mockResolvedValueOnce(ok(view({ answerPrices: prices })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect((await screen.findByLabelText(/^Large/)).closest("label")!.textContent).toBe("Large + $27.50 per month");
    expect(screen.getByLabelText(/^Yes/).closest("label")!.textContent).toBe("Yes + $16.50 per month");
    expect(screen.getByText("Amounts are what each choice adds over the first choice, all-in.")).toBeTruthy();
    expect(screen.getByLabelText(/^Standard/).closest("label")!.textContent).toBe("Standard");
  });

  it("hides the amounts while they were priced for different answers than the ones on screen", async () => {
    let later!: (response: Response) => void;
    fetchMock.mockResolvedValueOnce(ok(view({ answerPrices: prices }))).mockReturnValueOnce(new Promise<Response>((resolve) => { later = resolve; }));
    render(<ServiceEnrollmentCard requestId="r1" />);
    fireEvent.click(await screen.findByLabelText(/^Large/));
    expect(screen.queryByText(/\+ \$/)).toBeNull();
    later(ok(view({ answerPrices: { ...prices, spa: { no: { addsCents: 0 }, yes: { addsCents: 1_800 } } }, quotedAnswers: { pool_size: "large", spa: "no" } })));
    expect(await screen.findByText("+ $18.00 per month")).toBeTruthy();
  });

  const frequency = { key: "frequency", label: "How often", kind: "service_detail" as const, answers: [{ key: "monthly", label: "Monthly" }, { key: "weekly", label: "Weekly" }] };
  const lawn = { key: "lawn_size", label: "Lawn size", kind: "home_detail" as const, answers: [{ key: "none", label: "No lawn" }, { key: "large", label: "Large" }] };
  const gardenerView = (over: Partial<ServiceEnrollmentClientView>) => view({
    questions: [frequency, lawn], quote: { ...quote(4, 8_800), priceUnit: "per_home_per_visit" as const },
    quotedAnswers: { frequency: "monthly", lawn_size: "large" }, baseAnswers: { frequency: "monthly", lawn_size: "none" },
    answerPrices: {
      frequency: { monthly: { addsCents: 0, monthlyEstimateCents: 9_680 }, weekly: { addsCents: 0, monthlyEstimateCents: 41_947 } },
      lawn_size: { none: { addsCents: 0 }, large: { addsCents: 2_200 } },
    },
    ...over,
  });

  it("shows the monthly estimate next to each frequency once the home is fully answered", async () => {
    fetchMock.mockResolvedValueOnce(ok(gardenerView({ answers: { frequency: "monthly", lawn_size: "large" }, joined: true, joinedByYou: true })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect((await screen.findByLabelText(/^Weekly/)).closest("label")!.textContent).toBe("Weekly about $419.47 a month");
    expect(screen.getByLabelText(/^Monthly/).closest("label")!.textContent).toBe("Monthly about $96.80 a month");
  });

  it("never shows a monthly estimate for a home that is not answered yet, but shows per-visit amounts", async () => {
    fetchMock.mockResolvedValueOnce(ok(gardenerView({ savedHomeDetails: { lawn_size: "large" } })));
    render(<ServiceEnrollmentCard requestId="r1" />);
    expect((await screen.findByLabelText(/^Large/)).closest("label")!.textContent).toBe("Large + $22.00 per visit");
    expect(screen.queryByText(/a month/)).toBeNull();
  });
});
