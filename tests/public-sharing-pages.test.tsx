vi.mock("@/components/analytics/AnonymousObservation",()=>({AnonymousObservation:()=>null}));
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { PublicRequestSummary } from "@/lib/server/public-request-sharing";
const m = vi.hoisted(() => ({ request: vi.fn(), community: vi.fn() }));
vi.mock("@/lib/server/public-request-sharing", () => ({ getPublicRequest: m.request, getPublicCommunity: m.community }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("not found"); } }));
import RequestPage, { metadata } from "@/app/c/[communitySlug]/r/[requestToken]/page";
import CommunityPage, { metadata as communityMetadata } from "@/app/c/[communitySlug]/page";
const communityToken = "C".repeat(32), requestToken = "R".repeat(32);
const params = Promise.resolve({ communitySlug: communityToken, requestToken });
function summary(): PublicRequestSummary { return { enrollmentAvailability: "open", service: "Lawn care", status: "collecting_interest", joinedHomes: 2, minimumHomes: 5, enrollmentClosesAt: null, providerName: null, verifiedBidders: 1, path: `/c/${communityToken}/r/${requestToken}`, priceLadder: { guaranteedPerHomeCents: 12000, tiers: [{ minHomes: 1, perHomeCents: 12000 }, { minHomes: 10, perHomeCents: 10000 }] } }; }
const noProgress = { homesToStart: null, currentPerHomeCents: null, nextPerHomeCents: null, homesToNextTier: null, streets: [] };
function communityCard() { return { ...summary(), progress: noProgress }; }
beforeEach(() => { vi.resetAllMocks(); m.request.mockResolvedValue(summary()); });
it("renders the actual open page's enrollment CTA and accepted full-term price", async () => {
  const html = renderToStaticMarkup(await RequestPage({ params })); expect(html).toContain("Continue to enrollment"); expect(html).toContain("save a card"); expect(html).toContain("$120.00"); expect(html).toContain("full service term");
});
it.each([
  ["closed", "Enrollment is closed"], ["not_ready", "Enrollment is not open yet"],
  ["full", "This group is full"], ["unavailable", "Enrollment is currently unavailable"],
] as const)("renders truthful %s without a nonfunctional enrollment CTA", async (enrollmentAvailability, message) => {
  m.request.mockResolvedValue({ ...summary(), enrollmentAvailability });
  const html = renderToStaticMarkup(await RequestPage({ params })); expect(html).toContain(message);
  expect(html).not.toContain("Continue to enrollment"); expect(html).not.toContain("save a card"); expect(html).not.toContain("Your final price is set when enrollment closes"); expect(html).not.toContain("more homes to unlock");
  expect(html).toContain('href="/app/homeowner/community"'); expect(html).toContain("Already joined?"); expect(html).toContain("Provider-accepted pricing");
});
it("does not invent a price or render card enrollment on the actual unpriced page", async () => {
  m.request.mockResolvedValue({ ...summary(), priceLadder: null, enrollmentAvailability: "not_ready" });
  const html = renderToStaticMarkup(await RequestPage({ params })); expect(html).not.toContain("$120"); expect(html).not.toContain("Group price ladder"); expect(html).not.toContain("Continue to enrollment");
});
it("keeps an awarded page available as read-only with provider/count information", async () => {
  m.request.mockResolvedValue({ ...summary(), status: "awarded", enrollmentAvailability: "closed", providerName: "Approved Service Company" });
  const html = renderToStaticMarkup(await RequestPage({ params })); expect(html).toContain("Awarded provider: Approved Service Company"); expect(html).toContain("2 homes joined"); expect(html).not.toContain("Continue to enrollment");
});
it("continues to fail closed for revoked or unpublished public links", async () => { m.request.mockResolvedValue(null); await expect(RequestPage({ params })).rejects.toThrow("not found"); });
it("renders each availability state on actual community cards while retaining service-summary links", async () => {
  m.community.mockResolvedValue({ name: "Shared Community", comingSoon: [], requests: [communityCard(), { ...communityCard(), path: "/closed", enrollmentAvailability: "closed" }, { ...communityCard(), path: "/pending", enrollmentAvailability: "not_ready" }] });
  const html = renderToStaticMarkup(await CommunityPage({ params })); expect(html).toContain("Enrollment open"); expect(html).toContain("Enrollment is closed"); expect(html).toContain("Enrollment is not open yet"); expect(html).toContain("View service");
});
it("keeps no-index and no-referrer metadata on the public page", () => { expect(metadata.robots).toEqual({ index: false, follow: false }); expect(metadata.referrer).toBe("no-referrer"); });

it.each([metadata, communityMetadata])("keeps shared-page previews generic and no-index", pageMetadata => {
 expect(pageMetadata.robots).toEqual({index:false,follow:false});expect(pageMetadata.referrer).toBe("no-referrer");
 expect(pageMetadata.openGraph).toMatchObject({images:[{url:"https://bundleen.com/share-preview.png",width:1200,height:630}]});
 expect(pageMetadata.twitter).toMatchObject({card:"summary_large_image"});
 const serialized=JSON.stringify(pageMetadata);expect(serialized).not.toContain(communityToken);expect(serialized).not.toContain(requestToken);expect(serialized).not.toContain("Lawn care");
});

it("shows live progress by street, the current tier price and coming-soon interest on the community page (#129)", async () => {
  m.community.mockResolvedValue({ name: "Maple Ridge HOA", comingSoon: [{ key: "pet_waste", name: "Pet waste removal", interested: 4 }, { key: "solar_cleaning", name: "Solar panel cleaning", interested: 0 }], requests: [{ ...summary(), service: "Pool care", progress: { homesToStart: 2, currentPerHomeCents: 17000, nextPerHomeCents: 15500, homesToNextTier: 4, streets: [{ street: "Maple Ridge", homes: 2 }, { street: "Cedar Lane", homes: 1 }] } }] });
  const html = renderToStaticMarkup(await CommunityPage({ params }));
  expect(html).toContain("2 more homes to start pool care");
  expect(html).toContain("Current full-term estimate $170 per home · 4 homes more → $155");
  expect(html).toContain("Maple Ridge: 2 homes");
  expect(html).toContain("Cedar Lane: 1 home");
  expect(html).toContain("Join →");
  expect(html).toContain("Share Maple Ridge HOA");
  expect(html).toContain("4 neighbors interested");
  expect(html).toContain("Be the first to show interest");
  expect(html).toContain("I&#x27;m interested");
});

it("shows a standard service's own name and current price on the community page (#129)", async () => {
  m.community.mockResolvedValue({ name: "Maple Ridge HOA", comingSoon: [], requests: [{ ...summary(), service: "Lawn care", priceLadder: null, status: "awarded", joinedHomes: 4, enrollmentAvailability: "join_in_account", progress: noProgress,
    standardPrice: { status: "priced", serviceKey: "gardener", name: "Gardener", priceUnit: "per_home_per_month", cadenceLabel: "Every 2 weeks", basePriceFor: ["Lawn size: Small"], fromCents: 18_700, tiers: [], homesJoined: 4, homesToNextTier: 2, nextTierCents: 17_000 } }] });
  const html = renderToStaticMarkup(await CommunityPage({ params }));
  expect(html).toContain("Gardener"); expect(html).not.toContain("Lawn care");
  expect(html).toContain("Now from $187 a month per home · 2 more homes lower it to $170");
  expect(html).toContain("For a standard home (Lawn size: Small). Includes Bundleen’s fee.");
});

it("sends residents to their account to join a standard service, without a card step", async () => {
  m.request.mockResolvedValue({ ...summary(), priceLadder: null, status: "awarded", joinedHomes: 5, enrollmentAvailability: "join_in_account" });
  const html = renderToStaticMarkup(await RequestPage({ params }));
  expect(html).toContain("5 homes joined"); expect(html).toContain("Sign in to join"); expect(html).toContain("joining charges nothing");
  expect(html).not.toContain("Enrollment is closed"); expect(html).not.toContain("save a card");
});

it("says whether the shared request's prices include Bundleen's fee (#49)", async () => {
  m.request.mockResolvedValue({ ...summary(), priceIncludesFee: true });
  const open = renderToStaticMarkup(await RequestPage({ params })); expect(open).toContain("Prices shown include Bundleen’s fee."); expect(open).not.toContain("Prices shown are the provider’s");
  m.request.mockResolvedValue({ ...summary(), priceIncludesFee: true, enrollmentAvailability: "closed" });
  expect(renderToStaticMarkup(await RequestPage({ params }))).toContain("These prices include Bundleen’s fee.");
  m.request.mockResolvedValue({ ...summary(), enrollmentAvailability: "closed" });
  expect(renderToStaticMarkup(await RequestPage({ params }))).toContain("Bundleen’s fee is added to each charge.");
});
