// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ user: vi.fn(), mutation: vi.fn(), join: vi.fn(), publicRequest: vi.fn() }));
vi.mock("@/lib/server/hoa-api", async (original) => ({ ...await original<object>(), requireHoaUser: m.user, requireHoaMutation: m.mutation }));
vi.mock("@/lib/server/service-template-enrollment", () => ({ joinServiceEnrollment: m.join, getServiceEnrollment: vi.fn(), cancelServiceEnrollment: vi.fn() }));
vi.mock("@/lib/server/public-request-sharing", async (original) => ({ ...await original<object>(), getPublicRequest: m.publicRequest }));
vi.mock("@/lib/server/db", () => ({ db: {} }));
vi.mock("@/components/analytics/AnonymousObservation", () => ({ AnonymousObservation: () => null }));

import RequestPage from "@/app/c/[communitySlug]/r/[requestToken]/page";
import { POST as joinRoute } from "@/app/api/hoa/requests/[requestId]/service-enrollment/route";
import { GET as openInvite } from "@/app/api/neighbor-invite/[code]/route";
import { InviteNeighbors } from "@/components/sharing/InviteNeighbors";
import { InstantPrices } from "@/components/marketing/InstantPrices";
import { neighborInviteMessage } from "@/lib/neighbor-invite";
import { recordInviteJoin } from "@/lib/server/neighbor-invite-joins";

const code = "c".repeat(32);
const url = `https://bundleen.com/c/${"a".repeat(32)}/r/${"b".repeat(32)}?ref=${code}`;
const fetcher = vi.fn();
beforeEach(() => { vi.resetAllMocks(); vi.stubGlobal("fetch", fetcher); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("invite message (#120)", () => {
  it("states the homes still needed and the real prices", () => {
    expect(neighborInviteMessage({ service: "Pool care", url, price: { homesNeeded: 2, fromCents: 18_700, toCents: 17_050, unit: "per month", myHomeOnly: true } }))
      .toBe(`I joined pool care through Bundleen. If 2 more homes in our community join, the group price drops for all of us. For my home it goes from $187 to $170.50 per month: ${url}`);
  });
  it("names no price when no larger group costs less", () => {
    const message = neighborInviteMessage({ service: "Pool care", url, price: null });
    expect(message).not.toContain("$");
    expect(message).toContain(url);
  });
});

describe("invite panel", () => {
  it("shows how many neighbors joined and shares the resident's own link", async () => {
    fetcher.mockResolvedValueOnce(Response.json({ available: true, joinedFromLink: 2 })).mockResolvedValueOnce(Response.json({ url, service: "Pool care", message: `Join us: ${url}` }));
    render(<InviteNeighbors requestId="request" />);
    expect(await screen.findByText("2 neighbors joined from your link.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Invite neighbors" }));
    const text = await screen.findByRole("link", { name: "Text message" });
    expect(text.getAttribute("href")).toBe(`sms:?&body=${encodeURIComponent(`Join us: ${url}`)}`);
    expect(screen.getByRole("link", { name: "Email" }).getAttribute("href")).toContain(encodeURIComponent(url));
    fireEvent.click(screen.getByRole("button", { name: "Show QR code" }));
    expect((await screen.findByAltText("QR code for your invite link")).getAttribute("src")).toMatch(/^data:image\/png/);
    expect(fetcher.mock.calls[1]).toEqual(["/api/hoa/requests/request/neighbor-invite", { method: "POST", credentials: "same-origin" }]);
  });
  it("stays hidden when the service cannot be shared and nobody joined", async () => {
    fetcher.mockResolvedValueOnce(Response.json({ available: false, joinedFromLink: 0 }));
    const { container } = render(<InviteNeighbors requestId="request" />);
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
    expect(container.innerHTML).toBe("");
  });
  it("offers an invite with real numbers on the price page", async () => {
    fetcher.mockResolvedValueOnce(Response.json({ status: "matched", communityName: "Maple Park", services: [{ status: "priced", serviceKey: "pool_care", name: "Pool care", priceUnit: "per_home_per_month", cadenceLabel: "Weekly", basePriceFor: [], fromCents: 18_700, tiers: [], homesJoined: 4, homesToNextTier: 2, nextTierCents: 17_050 }] }));
    render(<InstantPrices />);
    fireEvent.change(screen.getByLabelText("Street address"), { target: { value: "1 Main St" } });
    fireEvent.change(screen.getByLabelText("ZIP code"), { target: { value: "92602" } });
    fireEvent.click(screen.getByRole("button", { name: "See prices" }));
    fireEvent.click(await screen.findByRole("button", { name: "Invite neighbors" }));
    expect(screen.getByText(/If 2 more homes in Maple Park join pool care on Bundleen, the price drops to \$170\.50 per month/)).toBeTruthy();
  });
});

describe("following an invite link", () => {
  it("remembers the link, then opens the resident's services", async () => {
    const response = await openInvite(new Request("https://bundleen.test/api/neighbor-invite/x"), { params: Promise.resolve({ code }) });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/app/homeowner/community");
    expect(response.headers.get("set-cookie")).toMatch(new RegExp(`^bundleen_neighbor_invite=${code}; .*HttpOnly; SameSite=Lax`));
  });
  it("stores nothing for a malformed code", async () => {
    const response = await openInvite(new Request("https://bundleen.test/x"), { params: Promise.resolve({ code: "x; Domain=evil.test" }) });
    expect(response.headers.get("set-cookie")).toBeNull();
  });
  it("shows a standard service's prices and keeps the link through sign-in", async () => {
    m.publicRequest.mockResolvedValue({ enrollmentAvailability: "join_in_account", service: "Pool care", status: "awarded", joinedHomes: 4, minimumHomes: null, enrollmentClosesAt: null, path: "/x", priceLadder: null, providerName: "Blue Pools", verifiedBidders: 0,
      standardPrice: { status: "priced", serviceKey: "pool_care", name: "Pool care", priceUnit: "per_home_per_month", cadenceLabel: "Weekly", basePriceFor: [], fromCents: 18_700, tiers: [], homesJoined: 4, homesToNextTier: 2, nextTierCents: 17_050 } });
    const html = renderToStaticMarkup(await RequestPage({ params: Promise.resolve({ communitySlug: "a".repeat(32), requestToken: "b".repeat(32) }), searchParams: Promise.resolve({ ref: code }) }));
    expect(html).toContain(`href="/api/neighbor-invite/${code}"`);
    expect(html).toContain("$187");
    expect(html).toContain("2 more homes to lower the price to $170.50/month");
  });
  it("passes the remembered link to the join", async () => {
    m.mutation.mockResolvedValue({ ok: true, user: { id: "neighbor" } });
    m.join.mockResolvedValue({});
    const body = { action: "join", answers: { spa: "no" }, expectedTotalCents: 18_700, acceptedTermsVersion: "v1", acceptedSeller: "Blue Pools" };
    await joinRoute(new Request("https://bundleen.test/api/x", { method: "POST", headers: { "Content-Type": "application/json", cookie: `other=1; bundleen_neighbor_invite=${code}` }, body: JSON.stringify(body) }), { params: Promise.resolve({ requestId: "request" }) });
    expect(m.join).toHaveBeenCalledWith("neighbor", "request", body, code);
  });
  it.each([
    ["another service", { requestId: "other" }], ["the inviter", { userId: "inviter" }], ["the inviter's own home", { unitId: "home" }],
  ])("does not count a join by %s", async (_label, change) => {
    const createMany = vi.fn();
    const tx = { neighborReferralLink: { findUnique: async () => ({ code, requestId: "request", referrerUserId: "inviter", referrerUnitId: "home" }) }, neighborInviteJoin: { createMany } };
    const join = { code, requestId: "request", userId: "neighbor", unitId: "next-door" };
    await recordInviteJoin(tx as never, { ...join, ...change });
    expect(createMany).not.toHaveBeenCalled();
    await recordInviteJoin(tx as never, join);
    expect(createMany).toHaveBeenCalledTimes(1);
  });
});
