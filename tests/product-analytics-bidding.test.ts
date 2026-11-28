import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ bid: vi.fn(), agreement: vi.fn(), request: vi.fn(), consent: vi.fn(), query: vi.fn(), upsert: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: {
  serviceBid: { findUnique: m.bid }, serviceAgreement: { findUnique: m.agreement },
  hoaServiceRequest: { findUnique: m.request }, $transaction: m.transaction,
} }));
import { captureBidSubmitted, captureRequestAwarded } from "@/lib/server/product-analytics-bidding";
import { productEventUuid } from "@/lib/server/product-analytics";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";
const originalTime = new Date("2026-01-02T00:00:00Z"), revisionTime = new Date("2026-01-10T00:00:00Z");
function bid() { return { id: "bid", requestId: "request", providerUserId: "provider", status: "submitted", createdAt: originalTime, submittedAt: revisionTime, updatedAt: revisionTime, version: 4 }; }
function agreement() { return { id: "agreement", requestId: "request", awardedByUserId: "manager", createdAt: originalTime, updatedAt: revisionTime, awardedBy: { id: "manager", role: "hoa_staff" } }; }
function consent(grantedAt = new Date("2026-01-01T00:00:00Z"), epoch = "original-epoch") { return { allowed: true, version: ANALYTICS_CONSENT_VERSION, epoch, grantedAt }; }
beforeEach(() => {
  vi.resetAllMocks(); vi.stubEnv("PRODUCT_ANALYTICS_ENABLED", "1"); vi.stubEnv("POSTHOG_PROJECT_KEY", "phc_fixture"); vi.stubEnv("POSTHOG_HOST", "https://us.i.posthog.com");
  m.bid.mockResolvedValue(bid()); m.agreement.mockResolvedValue(agreement());
  m.request.mockResolvedValue({ id: "request", communityId: "community", category: "landscaping" });
  m.consent.mockResolvedValue(consent());
  m.transaction.mockImplementation(fn => fn({ $queryRaw: m.query, productAnalyticsConsent: { findUnique: m.consent }, productAnalyticsEvent: { upsert: m.upsert } }));
});
afterEach(() => vi.unstubAllEnvs());
it("attributes a bid to the stored provider using original creation time, never mutable revision time", async () => {
  await captureBidSubmitted("provider", "request", "bid");
  expect(m.bid).toHaveBeenCalledWith({ where: { id: "bid" }, select: { id: true, requestId: true, providerUserId: true, status: true, createdAt: true } });
  expect(m.upsert.mock.calls[0][0].create).toMatchObject({ userId: "provider", event: "bid_submitted", occurredAt: originalTime, consentEpoch: "original-epoch", properties: { requestId: "request", communityId: "community", role: "provider" } });
});
it("keeps the same milestone identity and original time across revisions and resubmission retries", async () => {
  await captureBidSubmitted("provider", "request", "bid");
  m.bid.mockResolvedValue({ ...bid(), submittedAt: new Date("2026-02-01"), version: 99 });
  await captureBidSubmitted("provider", "request", "bid");
  expect(m.upsert.mock.calls[1][0]).toEqual(m.upsert.mock.calls[0][0]);
  expect(m.upsert.mock.calls[0][0]).toMatchObject({ where: { id: productEventUuid({ userId: "provider", event: "bid_submitted", eventId: "bid" }) }, update: {} });
});
it("suppresses a revised bid created before first consent or a later consent regrant", async () => {
  m.consent.mockResolvedValue(consent(new Date("2026-01-05"), "new-epoch"));
  await captureBidSubmitted("provider", "request", "bid"); expect(m.upsert).not.toHaveBeenCalled();
});
it.each([null, { ...bid(), providerUserId: "foreign" }, { ...bid(), requestId: "foreign" }, { ...bid(), status: "draft" }, { ...bid(), createdAt: null }])("does not invent a bid milestone from absent/foreign/draft/untimed context %#", async row => {
  m.bid.mockResolvedValue(row); await captureBidSubmitted("provider", "request", "bid"); expect(m.upsert).not.toHaveBeenCalled();
});
it("uses the persisted award actor, role, agreement identity and original creation time", async () => {
  await captureRequestAwarded("manager", "request", "agreement");
  expect(m.upsert.mock.calls[0][0]).toMatchObject({ where: { id: productEventUuid({ userId: "manager", event: "request_awarded", eventId: "agreement" }) },
    create: { userId: "manager", occurredAt: originalTime, event: "request_awarded", properties: { role: "hoa_staff", requestId: "request" } }, update: {} });
});
it("suppresses a different manager's authorized retry instead of collecting on either manager's behalf", async () => {
  await captureRequestAwarded("other-manager", "request", "agreement"); expect(m.consent).not.toHaveBeenCalled(); expect(m.upsert).not.toHaveBeenCalled();
});
it("does not retroactively collect an award when the original manager later grants analytics consent", async () => {
  m.consent.mockResolvedValue(consent(new Date("2026-01-05"), "regrant"));
  await captureRequestAwarded("manager", "request", "agreement"); expect(m.upsert).not.toHaveBeenCalled();
});
it("keeps award retries idempotent despite a later agreement update", async () => {
  await captureRequestAwarded("manager", "request", "agreement"); m.agreement.mockResolvedValue({ ...agreement(), updatedAt: new Date("2026-02-01") });
  await captureRequestAwarded("manager", "request", "agreement"); expect(m.upsert.mock.calls[1][0]).toEqual(m.upsert.mock.calls[0][0]);
});
it.each([null, { ...agreement(), requestId: "foreign" }, { ...agreement(), awardedByUserId: null }, { ...agreement(), awardedBy: null }, { ...agreement(), createdAt: null }, { ...agreement(), awardedBy: { id: "manager", role: "provider" } }])("fails closed for missing/foreign/unattributed award context %#", async row => {
  m.agreement.mockResolvedValue(row); await captureRequestAwarded("manager", "request", "agreement"); expect(m.upsert).not.toHaveBeenCalled();
});
it("supports the neighborhood manager's homeowner role without trusting a route role argument", async () => {
  m.agreement.mockResolvedValue({ ...agreement(), awardedBy: { id: "manager", role: "homeowner" } });
  await captureRequestAwarded("manager", "request", "agreement"); expect(m.upsert.mock.calls[0][0].create.properties.role).toBe("homeowner");
});
it("does not collect either milestone after consent revocation", async () => {
  m.consent.mockResolvedValue({ ...consent(), allowed: false }); await captureBidSubmitted("provider", "request", "bid"); await captureRequestAwarded("manager", "request", "agreement"); expect(m.upsert).not.toHaveBeenCalled();
});
it("makes analytics lookup/transaction failure optional after the business action succeeds", async () => {
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    m.bid.mockRejectedValue(new Error("unavailable")); await expect(captureBidSubmitted("provider", "request", "bid")).resolves.toBeUndefined();
    m.transaction.mockRejectedValue(new Error("unavailable")); await expect(captureRequestAwarded("manager", "request", "agreement")).resolves.toBeUndefined();
  } finally { warning.mockRestore(); }
});
it("does no bid/award context queries when analytics is disabled", async () => {
  vi.stubEnv("PRODUCT_ANALYTICS_ENABLED", "0"); await captureBidSubmitted("provider", "request", "bid"); await captureRequestAwarded("manager", "request", "agreement"); expect(m.bid).not.toHaveBeenCalled(); expect(m.agreement).not.toHaveBeenCalled();
});
