// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ServiceOfferRequest } from "@/lib/server/service-offers";

const mocks = vi.hoisted(() => ({ refresh: vi.fn(), gate: vi.fn(), award: vi.fn(), capture: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/lib/server/admin-api", async () => {
  const { NextResponse } = await import("next/server");
  return {
    requireAdminMutation: mocks.gate,
    readAdminBody: async (request: Request) => ({ ok: true, value: await request.json() }),
    adminErrorResponse: () => NextResponse.json({ error: "failed" }, { status: 409 }),
    validationErrorResponse: () => NextResponse.json({ error: "invalid" }, { status: 400 }),
  };
});
vi.mock("@/lib/server/hoa-market", () => ({ awardBid: mocks.award }));
vi.mock("@/lib/server/product-analytics-bidding", () => ({ captureRequestAwarded: mocks.capture }));

import { POST } from "@/app/api/admin/service-offers/route";
import { ServiceOfferList } from "@/components/admin/ServiceOfferList";

const prices = { priceUnit: "per_home_per_month" as const, tiers: [{ label: "3–5 homes", cents: 17_000 }, { label: "20+ homes", cents: 11_500 }], options: [{ label: "Pool size: Large", cents: 2_500 }] };
const request: ServiceOfferRequest = {
  requestId: "request-1", service: "Weekly pool care", community: "Synthetic HOA", communityId: "hoa-1", taxKnown: true,
  offers: [
    { bidId: "bid-a", version: 2, provider: "Fixture Pools", prices, validUntil: null, problem: null, providerUserId: "provider-a", missingPapers: [] },
    { bidId: "bid-b", version: 1, provider: "Lapsed Pools", prices, validUntil: null, problem: "insurance", providerUserId: "provider-b", missingPapers: [] },
    { bidId: "bid-c", version: 1, provider: "Unsigned Pools", prices, validUntil: null, problem: null, providerUserId: "provider-c", missingPapers: ["hoa_agreement", "workers_comp"] },
  ],
};

beforeEach(() => { vi.clearAllMocks(); mocks.gate.mockResolvedValue({ ok: true, user: { id: "admin-1" } }); mocks.award.mockResolvedValue("agreement-1"); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("present a provider (#146)", () => {
  it("shows each provider's prices, and offers no button for one with lapsed cover", () => {
    render(<ServiceOfferList requests={[request]} />);
    expect(screen.getByRole("region", { name: "Weekly pool care, Synthetic HOA" })).toHaveTextContent("3–5 homes: $170.00 · 20+ homes: $115.00");
    expect(screen.getByRole("button", { name: "Present Fixture Pools" })).toBeEnabled();
    expect(screen.getByText("This provider needs a current, approved insurance certificate.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Present Lapsed Pools" })).not.toBeInTheDocument();
  });

  it("names the missing signed papers, links to where they are recorded, and offers no button", () => {
    render(<ServiceOfferList requests={[request]} />);
    expect(screen.getByRole("link", { name: "Bundleen Community Service Agreement" })).toHaveAttribute("href", "/app/admin/communities/hoa-1");
    expect(screen.getByRole("link", { name: "Workers’ compensation" })).toHaveAttribute("href", "/app/admin/providers/provider-c");
    expect(screen.queryByRole("button", { name: "Present Unsigned Pools" })).not.toBeInTheDocument();
  });

  it("offers no provider where the service’s sales tax is not known (#145)", () => {
    render(<ServiceOfferList requests={[{ ...request, taxKnown: false }]} />);
    expect(screen.getByText(/Sales tax for this service is not set up/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Present / })).not.toBeInTheDocument();
  });

  it("asks once more, sends the version the admin saw, and keeps the result when the request leaves the list", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ agreementId: "agreement-1" }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const view = render(<ServiceOfferList requests={[request]} />);
    fireEvent.click(screen.getByRole("button", { name: "Present Fixture Pools" }));
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, present this provider" }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/admin/service-offers");
    expect(JSON.parse(init.body as string)).toEqual({ requestId: "request-1", bidId: "bid-a", expectedBidVersion: 2 });
    view.rerender(<ServiceOfferList requests={[]} />);
    expect(screen.getByRole("status")).toHaveTextContent("Residents of Synthetic HOA can now join with Fixture Pools.");
  });

  it("shows the server's reason when it refuses", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "The bid changed." }), { status: 409 })));
    render(<ServiceOfferList requests={[request]} />);
    fireEvent.click(screen.getByRole("button", { name: "Present Fixture Pools" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, present this provider" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The bid changed.");
  });

  const post = (body: unknown) => POST(new Request("https://bundleen.com/api/admin/service-offers", { method: "POST", body: JSON.stringify(body) }));

  it("awards as the signed-in admin, never as an id from the browser", async () => {
    expect((await post({ requestId: "request-1", bidId: "bid-a", expectedBidVersion: 2 })).status).toBe(201);
    expect(mocks.award).toHaveBeenCalledWith("admin-1", "request-1", { bidId: "bid-a", expectedBidVersion: 2 });
    expect((await post({ requestId: "request-1", bidId: "bid-a", expectedBidVersion: 2, userId: "other" })).status).toBe(400);
  });

  it("refuses anyone who is not an admin", async () => {
    mocks.gate.mockResolvedValue({ ok: false, response: new Response(null, { status: 403 }) });
    expect((await post({ requestId: "request-1", bidId: "bid-a", expectedBidVersion: 2 })).status).toBe(403);
    expect(mocks.award).not.toHaveBeenCalled();
  });
});
