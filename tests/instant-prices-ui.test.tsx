// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";

import { InstantPrices } from "@/components/marketing/InstantPrices";

const fetchMock = vi.fn();
function reply(status: number, body: unknown) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
}
const tiers = [
  { label: "3–5 homes", minHomes: 3, maxHomes: 5, totalCents: 18_700 },
  { label: "6–9 homes", minHomes: 6, maxHomes: 9, totalCents: 17_050 },
  { label: "10–19 homes", minHomes: 10, maxHomes: 19, totalCents: 14_850 },
  { label: "20+ homes", minHomes: 20, maxHomes: null, totalCents: 12_650 },
];

beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function lookUp(address = "12 Oak St", zip = "92618") {
  fireEvent.change(screen.getByLabelText("Street address"), { target: { value: address } });
  fireEvent.change(screen.getByLabelText("ZIP code"), { target: { value: zip } });
  fireEvent.click(screen.getByRole("button", { name: "See prices" }));
}

describe("instant prices page (#117)", () => {
  it("shows the community, each priced service's from price, ladder and homes to the next price, and coming-soon services", async () => {
    fetchMock.mockImplementation(() => reply(200, {
      status: "matched", communityName: "Oak HOA", services: [
        { status: "priced", serviceKey: "pool_care", name: "Pool care", priceUnit: "per_home_per_month", cadenceLabel: "Weekly, year-round", basePriceFor: ["Pool size: Standard", "Attached spa: No"], fromCents: 18_700, tiers, homesJoined: 4, homesToNextTier: 2, nextTierCents: 17_050 },
        { status: "coming_soon", serviceKey: "gardener", name: "Gardener", takesInterest: false },
        { status: "coming_soon", serviceKey: "solar_cleaning", name: "Solar panel cleaning", takesInterest: true },
      ],
    }));
    render(<InstantPrices />);
    lookUp();
    expect(await screen.findByRole("heading", { name: "You're in Oak HOA" })).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ addressLine1: "12 Oak St", unit: null, postalCode: "92618" });

    const pool = screen.getByRole("heading", { name: "Pool care" }).closest("li")!;
    expect(within(pool).getByText("from $187/month")).toBeInTheDocument();
    expect(within(pool).getByLabelText("Pool care price by group size")).toHaveTextContent("3–5 homes $187 · 6–9 homes $170.50 · 10–19 homes $148.50 · 20+ homes $126.50 per month");
    expect(within(pool).getByText("4 homes joined · 2 more homes to lower the price to $170.50/month")).toBeInTheDocument();

    const gardener = screen.getByRole("heading", { name: "Gardener" }).closest("li")!;
    expect(within(gardener).getByText("Coming soon")).toBeInTheDocument();
    expect(within(gardener).queryByRole("button", { name: "I'm interested" })).toBeNull();
    const solar = screen.getByRole("heading", { name: "Solar panel cleaning" }).closest("li")!;
    expect(within(solar).getByRole("button", { name: "I'm interested" })).toBeInTheDocument();
  });

  it("offers email capture and the add-my-home request outside any community", async () => {
    fetchMock.mockImplementation(() => reply(200, { status: "outside" }));
    render(<InstantPrices />);
    lookUp();
    expect(await screen.findByRole("heading", { name: "We'll let you know when Bundleen reaches you" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ask to have your home added" })).toHaveAttribute("href", "/request-address");
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("never submits the address natively before hydration", () => {
    const html = renderToString(<InstantPrices />);
    expect(html).toMatch(/<form[^>]*method="post"/);
    expect(html).toMatch(/<button type="submit" disabled=""/);
  });

  it("clears the previous community when the next address is invalid", async () => {
    fetchMock.mockImplementation(() => reply(200, { status: "matched", communityName: "Oak HOA", services: [] }));
    render(<InstantPrices />);
    lookUp();
    await screen.findByRole("heading", { name: "You're in Oak HOA" });
    lookUp("99 Elm St", "926");
    expect(await screen.findByText("Enter a 5-digit ZIP code.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "You're in Oak HOA" })).toBeNull();
  });

  it("checks the ZIP code before sending anything", async () => {
    render(<InstantPrices />);
    lookUp("12 Oak St", "926");
    expect(await screen.findByText("Enter a 5-digit ZIP code.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
