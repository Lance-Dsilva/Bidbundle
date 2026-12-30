import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ request: vi.fn(), community: vi.fn(), counts: vi.fn(), streets: vi.fn(), enrollments: vi.fn(), interest: vi.fn(), priced: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: { serviceCatalogStatus: { findMany: async () => [] }, hoaServiceRequest: { findUnique: m.priced }, requestPublicShare: { findFirst: m.request }, communityPublicShare: { findFirst: m.community }, hoaRequestParticipation: { groupBy: m.counts, findMany: m.streets }, serviceTemplateEnrollment: { findMany: m.enrollments }, serviceInterest: { groupBy: m.interest } } }));
import { getPublicRequest, getPublicCommunity } from "@/lib/server/public-request-sharing";
import { templateHash } from "@/lib/server/service-template-requests";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
const communityToken = "C".repeat(32), requestToken = "R".repeat(32), now = new Date("2026-11-28T12:00:00Z");
function row() { return { id: "private_request_id", stripeTestEnrollmentRequired: true, category: "lawn", status: "collecting_interest", participantsLockedAt: null as Date | null, enrollmentClosesAt: null as Date | null,
  maxHomes: 10, minHomes: 1, totalOccurrences: 2, poolTemplate: null as unknown, _count: { participations: 2 },
  priceCommitment: { acceptedAt: new Date("2026-11-27"), guaranteedPerHomeCents: 12000, tiers: [{ minHomes: 1, perHomeCents: 12000 }, { minHomes: 10, perHomeCents: 10000 }] } };
}
beforeEach(() => {
  vi.resetAllMocks(); vi.useFakeTimers(); vi.setSystemTime(now);
  for (const [key, value] of Object.entries({ PUBLIC_REQUEST_SHARING: "1", STRIPE_TEST_PAYMENTS: "1", STRIPE_SECRET_KEY: "sk_test_fixture", NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_fixture" })) vi.stubEnv(key, value);
  m.request.mockResolvedValue({ request: row() });
  m.counts.mockResolvedValue([]);
  m.streets.mockResolvedValue([]);
  m.interest.mockResolvedValue([]);
  m.enrollments.mockResolvedValue([]);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });
it("announces open enrollment only from a supported accepted request snapshot", async () => {
  const summary = await getPublicRequest(communityToken, requestToken); expect(summary?.enrollmentAvailability).toBe("open");
  expect(Object.keys(summary!).sort()).toEqual(["enrollmentAvailability", "enrollmentClosesAt", "joinedHomes", "minimumHomes", "path", "priceIncludesFee", "priceLadder", "providerName", "service", "status", "verifiedBidders"].sort());
  expect(JSON.stringify(summary)).not.toMatch(/participantsLockedAt|maxHomes|totalOccurrences|poolTemplate|acceptedAt|sk_test_|pk_test_|private_request_id|stripeTestEnrollmentRequired/);
});
it.each(["open_for_bids", "bidding_closed", "awarded", "scheduled", "in_progress"])("keeps published %s summaries visible but closes enrollment", async status => {
  m.request.mockResolvedValue({ request: { ...row(), status } }); expect((await getPublicRequest(communityToken, requestToken))?.enrollmentAvailability).toBe("closed");
});
it("does not invite enrollment after participants are locked", async () => {
  m.request.mockResolvedValue({ request: { ...row(), participantsLockedAt: new Date("2026-11-27T17:43:21Z") } });
  const result = await getPublicRequest(communityToken, requestToken); expect(result?.enrollmentAvailability).toBe("closed"); expect(JSON.stringify(result)).not.toContain("17:43:21");
});
it.each([now, new Date(now.getTime() - 1)])("closes enrollment exactly at and after its deadline %s", async enrollmentClosesAt => {
  m.request.mockResolvedValue({ request: { ...row(), enrollmentClosesAt } }); expect((await getPublicRequest(communityToken, requestToken))?.enrollmentAvailability).toBe("closed");
});
it("allows a future deadline without inventing one for an undated request", async () => {
  expect((await getPublicRequest(communityToken, requestToken))?.enrollmentAvailability).toBe("open");
  m.request.mockResolvedValue({ request: { ...row(), enrollmentClosesAt: new Date(now.getTime() + 1) } }); expect((await getPublicRequest(communityToken, requestToken))?.enrollmentAvailability).toBe("open");
});
it("does not promise card enrollment before provider price acceptance", async () => {
  const request = row(); request.priceCommitment.acceptedAt = null as never; m.request.mockResolvedValue({ request });
  const result = await getPublicRequest(communityToken, requestToken); expect(result?.enrollmentAvailability).toBe("not_ready"); expect(result?.priceLadder).toBeNull();
});
it.each([0, -1, 11000, 12000.5])("withholds arbitrary/invalid cap %s rather than publishing an invented price", async cap => {
  const request = row(); request.priceCommitment.guaranteedPerHomeCents = cap; m.request.mockResolvedValue({ request });
  const result = await getPublicRequest(communityToken, requestToken); expect(result?.enrollmentAvailability).toBe("not_ready"); expect(result?.priceLadder).toBeNull();
});
it("preserves a legitimately retained lower tier after homes withdraw", async () => {
  const request = row(); request.priceCommitment.guaranteedPerHomeCents = 10000; m.request.mockResolvedValue({ request });
  const result = await getPublicRequest(communityToken, requestToken); expect(result?.enrollmentAvailability).toBe("open"); expect(result?.priceLadder?.guaranteedPerHomeCents).toBe(11000); expect(result?.joinedHomes).toBe(2);
});
it("withholds the capped-card CTA for structured pool requests", async () => {
  m.request.mockResolvedValue({ request: { ...row(), poolTemplate: { version: 1 } } }); const result = await getPublicRequest(communityToken, requestToken);
  expect(result?.enrollmentAvailability).toBe("not_ready"); expect(result).not.toHaveProperty("poolTemplate");
});
it("does not promise a charge below the supported per-visit minimum", async () => {
  const request = row(); request.totalOccurrences = 3; request.priceCommitment.guaranteedPerHomeCents = 100; request.priceCommitment.tiers = [{ minHomes: 1, perHomeCents: 100 }];
  m.request.mockResolvedValue({ request }); expect((await getPublicRequest(communityToken, requestToken))?.enrollmentAvailability).toBe("not_ready");
});
it.each([2, 1])("marks the group full at or beyond maxHomes=%s", async maxHomes => {
  m.request.mockResolvedValue({ request: { ...row(), maxHomes } }); expect((await getPublicRequest(communityToken, requestToken))?.enrollmentAvailability).toBe("full");
});
it.each([
  ["STRIPE_TEST_PAYMENTS", "0"], ["STRIPE_SECRET_KEY", ""], ["STRIPE_SECRET_KEY", "sk_live_fixture"],
  ["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", ""], ["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_live_fixture"],
])("withholds enrollment when sandbox configuration is unavailable without disclosing which setting %s", async (key, value) => {
  vi.stubEnv(key, value); const result = await getPublicRequest(communityToken, requestToken); expect(result?.enrollmentAvailability).toBe("unavailable"); expect(result?.priceLadder).not.toBeNull(); expect(JSON.stringify(result)).not.toContain(key);
});
it("uses the same availability projection for community cards", async () => {
  m.community.mockResolvedValue({ community: { name: "Shared community", hoaRequests: [{ ...row(), status: "awarded", publicShare: { token: requestToken } }] } });
  const result = await getPublicCommunity(communityToken); expect(result?.requests[0].enrollmentAvailability).toBe("closed"); expect(JSON.stringify(result)).not.toContain("participantsLockedAt");
});
it("withholds a legacy false-policy request when even declined participation needs billing review", async () => {
  m.request.mockResolvedValue({ request: { ...row(), stripeTestEnrollmentRequired: false, _count: { participations: 0 } } });
  m.counts.mockResolvedValue([{ requestId: "private_request_id", _count: { _all: 1 } }]);
  const result = await getPublicRequest(communityToken, requestToken); expect(result?.enrollmentAvailability).toBe("not_ready"); expect(result?.joinedHomes).toBe(0);
  expect(m.counts).toHaveBeenCalledWith({ by: ["requestId"], where: { requestId: { in: ["private_request_id"] } }, _count: { _all: true } });
  expect(JSON.stringify(result)).not.toMatch(/private_request_id|stripeTestEnrollmentRequired|_all/);
});
it("preserves an empty false-policy request that can activate safely on first consent", async () => {
  m.request.mockResolvedValue({ request: { ...row(), stripeTestEnrollmentRequired: false, _count: { participations: 0 } } });
  expect((await getPublicRequest(communityToken, requestToken))?.enrollmentAvailability).toBe("open");
});
it("batches legacy readiness counts across the community listing rather than querying each request", async () => {
  m.community.mockResolvedValue({ community: { name: "Shared community", hoaRequests: [
    { ...row(), id: "legacy_a", stripeTestEnrollmentRequired: false, publicShare: { token: requestToken } },
    { ...row(), id: "legacy_b", stripeTestEnrollmentRequired: false, publicShare: { token: "B".repeat(32) } },
  ] } });
  m.counts.mockResolvedValue([{ requestId: "legacy_a", _count: { _all: 1 } }]);
  const result = await getPublicCommunity(communityToken); expect(m.counts).toHaveBeenCalledOnce();
  expect(result?.requests.map(r => r.enrollmentAvailability)).toEqual(["not_ready", "open"]);
});
it("adds street counts and coming-soon interest to community cards without addresses (#129)", async () => {
  m.community.mockResolvedValue({ community: { id: "community_1", name: "Shared community", hoaRequests: [{ ...row(), publicShare: { token: requestToken } }] } });
  m.streets.mockResolvedValue([{ requestId: "private_request_id", unit: { addressLine1: "11804 Cedar Lane" } }, { requestId: "private_request_id", unit: { addressLine1: "11806 Cedar Lane" } }]);
  m.interest.mockResolvedValue([{ serviceKey: "pet_waste", _count: { _all: 3 } }]);
  const result = await getPublicCommunity(communityToken);
  expect(result?.requests[0].progress).toMatchObject({ streets: [{ street: "Cedar Lane", homes: 2 }], currentPerHomeCents: 13200, homesToStart: 0 });
  expect(result?.comingSoon.find((service) => service.key === "pet_waste")?.interested).toBe(3);
  expect(m.interest.mock.calls[0][0].where.communityId).toBe("community_1");
  expect(m.streets.mock.calls[0][0].where).toEqual({ requestId: { in: ["private_request_id"] }, response: "joined", unitId: { not: null } });
  expect(JSON.stringify(result)).not.toMatch(/11804|11806|community_1|private_request_id/);
});
it('opens only current-mode requests with fully configured enabled live payments', async () => {
 for (const [key,value] of Object.entries({STRIPE_MODE:'live',NEXT_PUBLIC_STRIPE_MODE:'live',STRIPE_PAYMENTS_ENABLED:'1',STRIPE_SECRET_KEY:'sk_live_fixture',NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'pk_live_fixture',STRIPE_WEBHOOK_SECRET:'whsec_platform',STRIPE_CONNECT_WEBHOOK_SECRET:'whsec_connect',STRIPE_TEST_PAYMENTS:'0'})) vi.stubEnv(key,value);
 m.request.mockResolvedValue({request:{...row(),stripeMode:'live'}});
 expect((await getPublicRequest(communityToken,requestToken))?.enrollmentAvailability).toBe('open');
 vi.stubEnv('STRIPE_PAYMENTS_ENABLED','0');
 expect((await getPublicRequest(communityToken,requestToken))?.enrollmentAvailability).toBe('unavailable');
 vi.stubEnv('STRIPE_PAYMENTS_ENABLED','1');m.request.mockResolvedValue({request:{...row(),stripeMode:'test'}});
 expect((await getPublicRequest(communityToken,requestToken))?.enrollmentAvailability).toBe('unavailable');
});

// Pool care and gardening residents enroll on the agreement, after the award (#122).
function standardService(change: Record<string, unknown> = {}) {
  return { ...row(), serviceTemplateKey: "pool_weekly", status: "awarded", participantsLockedAt: now, minHomes: null, maxHomes: null, priceCommitment: null, _count: { participations: 0 },
    agreement: { status: "active", _count: { templateEnrollments: 5 }, provider: { providerProfile: { companyName: "Example Pools" } } }, ...change };
}
it("counts enrolled homes and invites residents to join an awarded standard service", async () => {
  vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1"); m.request.mockResolvedValue({ request: standardService() });
  const pool = structuredClone(getServiceTemplate("pool_care")!);
  m.priced.mockResolvedValue({ serviceTemplateKey: "pool_care", serviceTemplateSnapshot: pool, serviceTemplateHash: templateHash(pool), agreement: { id: "a1", rateCard: { rateCard: { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } } } } });
  // The price a sixth home would pay, with Bundleen's fee (#120).
  expect(await getPublicRequest(communityToken, requestToken)).toMatchObject({ joinedHomes: 5, enrollmentAvailability: "join_in_account", providerName: "Example Pools", standardPrice: { fromCents: 17_050, homesToNextTier: 5, nextTierCents: 14_850 } });
});
it.each([
  ["before a provider is chosen", { status: "open_for_bids", agreement: null }, "1", "not_ready"],
  ["when the agreement is not active", { agreement: { ...standardService().agreement, status: "cancelled" } }, "1", "not_ready"],
  ["while standard services are paused", {}, "0", "unavailable"],
] as const)("does not offer to join a standard service %s", async (_name, change, flag, expected) => {
  vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", flag); m.request.mockResolvedValue({ request: standardService(change) });
  expect((await getPublicRequest(communityToken, requestToken))?.enrollmentAvailability).toBe(expected);
});
it("counts enrolled homes by street on the community page", async () => {
  vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1");
  m.community.mockResolvedValue({ community: { id: "c1", name: "Example HOA", hoaRequests: [{ ...standardService(), publicShare: { token: requestToken } }] } });
  m.enrollments.mockResolvedValue([{ requestId: "private_request_id", unit: { addressLine1: "12 Cedar Lane" } }, { requestId: "private_request_id", unit: { addressLine1: "14 Cedar Lane" } }]);
  const community = await getPublicCommunity(communityToken);
  expect(community?.requests[0]).toMatchObject({ joinedHomes: 5, progress: { streets: [{ street: "Cedar Lane", homes: 2 }] } });
  expect(m.enrollments).toHaveBeenCalledWith(expect.objectContaining({ where: { requestId: { in: ["private_request_id"] }, status: "active" } }));
});
