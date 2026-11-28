import { beforeEach, afterEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ visit: vi.fn(), review: vi.fn(), request: vi.fn(), consent: vi.fn(), upsert: vi.fn(), query: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: { serviceVisit: { findUnique: m.visit }, review: { findUnique: m.review }, hoaServiceRequest: { findUnique: m.request }, $transaction: m.transaction } }));
import { captureVisitProductEvent, productEventUuid } from "@/lib/server/product-analytics";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";
const completedAt = new Date("2026-01-02"), reviewedAt = new Date("2026-01-03");
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("PRODUCT_ANALYTICS_ENABLED", "1"); vi.stubEnv("POSTHOG_PROJECT_KEY", "phc_fixture"); vi.stubEnv("POSTHOG_HOST", "https://us.i.posthog.com");
  m.visit.mockResolvedValue({ homeownerUserId: "resident", status: "completed", completedAt, occurrence: { agreement: { requestId: "request" } } });
  m.review.mockResolvedValue({ id: "review", createdAt: reviewedAt, status: "published" });
  m.request.mockResolvedValue({ id: "request", communityId: "community", category: "landscaping" });
  m.consent.mockResolvedValue({ allowed: true, version: ANALYTICS_CONSENT_VERSION, epoch: "epoch", grantedAt: new Date("2026-01-01") });
  m.transaction.mockImplementation(fn => fn({ $queryRaw: m.query, productAnalyticsConsent: { findUnique: m.consent }, productAnalyticsEvent: { upsert: m.upsert } }));
});
afterEach(() => vi.unstubAllEnvs());
it("uses stored completion time and resident, never caller identity or retry time", async () => {
  await captureVisitProductEvent("visit", "visit_completed", "provider");
  expect(m.upsert.mock.calls[0][0].create).toMatchObject({ userId: "resident", occurredAt: completedAt, event: "visit_completed", consentEpoch: "epoch" });
});
it("does not collect a completion preceding a later grant", async () => {
  m.consent.mockResolvedValue({ allowed: true, version: ANALYTICS_CONSENT_VERSION, epoch: "new", grantedAt: reviewedAt });
  await captureVisitProductEvent("visit", "visit_completed"); expect(m.upsert).not.toHaveBeenCalled();
});
it("attributes review to its author and uses the persisted review identity and time", async () => {
  await captureVisitProductEvent("visit", "review_submitted", "reviewer");
  expect(m.review).toHaveBeenCalledWith({ where: { reviewerUserId_visitId: { reviewerUserId: "reviewer", visitId: "visit" } }, select: { id: true, createdAt: true, status: true } });
  expect(m.upsert.mock.calls[0][0].create).toMatchObject({ id: productEventUuid({ userId: "reviewer", event: "review_submitted", eventId: "review" }), userId: "reviewer", occurredAt: reviewedAt });
});
it.each([null, { id: "review", createdAt: reviewedAt, status: "removed" }])("suppresses absent or unpublished reviews", async review => {
  m.review.mockResolvedValue(review); await captureVisitProductEvent("visit", "review_submitted", "reviewer"); expect(m.upsert).not.toHaveBeenCalled();
});
it("requires an explicit review author", async () => { await captureVisitProductEvent("visit", "review_submitted"); expect(m.review).not.toHaveBeenCalled(); expect(m.upsert).not.toHaveBeenCalled(); });
it("does not substitute now when completion time is missing", async () => { m.visit.mockResolvedValue({ homeownerUserId: "resident", status: "completed", completedAt: null, occurrence: { agreement: { requestId: "request" } } }); await captureVisitProductEvent("visit", "visit_completed"); expect(m.upsert).not.toHaveBeenCalled(); });
