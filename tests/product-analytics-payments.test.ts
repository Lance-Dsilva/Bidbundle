import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ transaction: vi.fn(), retrieve: vi.fn(), event: vi.fn(), first: vi.fn(), payment: vi.fn(), methods: vi.fn(), agreement: vi.fn(), request: vi.fn(), consent: vi.fn(), query: vi.fn(), upsert: vi.fn(), mark: vi.fn() }));
vi.mock("stripe", () => ({ default: class { paymentIntents = { retrieve: m.retrieve }; } }));
vi.mock("@/lib/server/db", () => ({ db: { $transaction: m.transaction } }));
import { enqueueVerifiedPaymentOutcome, finalizeFinitePaymentAnalytics } from "@/lib/server/product-analytics-payments";
import { productEventUuid } from "@/lib/server/product-analytics";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";

const firstAt = new Date("2026-01-02T00:00:00Z"), laterAt = new Date("2026-01-06T00:00:00Z");
function event(id = "evt_first", eventType = "payment_intent.succeeded", occurredAt = firstAt) {
  return { id, eventType, objectId: "pi_owned", accountId: null as string | null, occurredAt, processedAt: null as Date | null };
}
function finite() { return { visitId: "visit", requestId: "frozen_request", communityId: "frozen_community", agreementId: "agreement", residentUserId: "original_payer", status: "succeeded", stripePaymentIntentId: "pi_owned", customerId: "cus_private", paymentMethodId: "pm_original", receiptEmail: "payer@example.invalid", amountCents: 10000, currency: "usd", reconciliationHoldReason: null }; }
function recurring() { return { ...finite(), id: "recurring_charge", payerUserId: "original_payer", paidAt: firstAt as Date | null }; }
function intent() { return { id: "pi_owned", livemode: false, amount: 10000, currency: "usd", customer: "cus_private", payment_method: "pm_original", receipt_email: "payer@example.invalid", status: "succeeded", metadata: { bundleenVisitId: "visit", bundleenRecurringChargeId: "recurring_charge" }, client_secret: "private-client-secret" }; }
const tx = { $queryRaw: m.query, stripeTestEvent: { findUniqueOrThrow: m.event, findFirst: m.first, updateMany: m.mark }, stripeTestPayment: { findUniqueOrThrow: m.payment }, stripeTestPaymentAttempt: { findMany: m.methods }, serviceAgreement: { findUnique: m.agreement }, hoaServiceRequest: { findUnique: m.request }, productAnalyticsConsent: { findUnique: m.consent }, productAnalyticsEvent: { upsert: m.upsert } };
let inbox: Map<string, ReturnType<typeof event>>, queued: Map<string, unknown>;
beforeEach(() => {
  vi.resetAllMocks(); for (const [key, value] of Object.entries({ PRODUCT_ANALYTICS_ENABLED: "1", POSTHOG_PROJECT_KEY: "phc_fixture", POSTHOG_HOST: "https://us.i.posthog.com", STRIPE_TEST_PAYMENTS: "1", STRIPE_SECRET_KEY: "sk_test_fixture" })) vi.stubEnv(key, value);
  inbox = new Map([["evt_first", event()]]); queued = new Map();
  m.event.mockImplementation(async ({ where }) => structuredClone(inbox.get(where.id)));
  m.first.mockImplementation(async ({ where }) => [...inbox.values()].filter(row => row.objectId === where.objectId && row.accountId === where.accountId && row.eventType === where.eventType).sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())[0] ?? null);
  m.mark.mockImplementation(async ({ where, data }) => { const e = inbox.get(where.id); if (!e || e.processedAt) return { count: 0 }; e.processedAt = data.processedAt; return { count: 1 }; });
  m.payment.mockResolvedValue(finite()); m.methods.mockResolvedValue([]); m.retrieve.mockResolvedValue(intent());
  m.agreement.mockResolvedValue({ requestId: "frozen_request", communityId: "frozen_community" });
  m.request.mockResolvedValue({ id: "frozen_request", communityId: "frozen_community", category: "landscaping" });
  m.consent.mockResolvedValue({ allowed: true, version: ANALYTICS_CONSENT_VERSION, epoch: "original_epoch", grantedAt: new Date("2026-01-01") });
  m.upsert.mockImplementation(async ({ where, create }) => { if (!queued.has(where.id)) queued.set(where.id, structuredClone(create)); return queued.get(where.id); });
  // Transactional state simulation, not a claim of real PostgreSQL locking.
  m.transaction.mockImplementation(async callback => {
    const savedInbox = structuredClone(inbox), savedQueued = structuredClone(queued);
    try { return await callback(tx); } catch (error) { inbox = savedInbox; queued = savedQueued; throw error; }
  });
});
afterEach(() => vi.unstubAllEnvs());
it("atomically queues an owned success for the frozen payer/context and marks the verified inbox", async () => {
  expect(await finalizeFinitePaymentAnalytics("evt_first", "visit")).toBe(1);
  const row = [...queued.values()][0];
  expect(row).toMatchObject({ userId: "original_payer", event: "payment_succeeded", occurredAt: firstAt, consentEpoch: "original_epoch", properties: { requestId: "frozen_request", communityId: "frozen_community", role: "homeowner" } });
  expect(inbox.get("evt_first")?.processedAt).toBeInstanceOf(Date);
  expect(m.upsert.mock.invocationCallOrder[0]).toBeLessThan(m.mark.mock.invocationCallOrder[0]);
  expect(m.consent).toHaveBeenCalledWith({ where: { userId: "original_payer" } });
  expect(JSON.stringify(row)).not.toMatch(/pi_owned|cus_private|pm_original|payer@example|private-client-secret/);
  expect(m.query.mock.calls.slice(0, 3).map(([strings]) => strings.join("?"))).toEqual([
    expect.stringContaining('FROM "ServiceVisit"'), expect.stringContaining('FROM "StripeTestPayment"'), expect.stringContaining('FROM "StripeTestEvent"'),
  ]);
});
it("deduplicates both repeated processing and distinct inbox IDs for one economic success", async () => {
  await finalizeFinitePaymentAnalytics("evt_first", "visit"); expect(await finalizeFinitePaymentAnalytics("evt_first", "visit")).toBe(0);
  inbox.set("evt_duplicate", event("evt_duplicate", "payment_intent.succeeded", laterAt));
  await finalizeFinitePaymentAnalytics("evt_duplicate", "visit"); expect(queued.size).toBe(1);
  expect(m.upsert.mock.calls[1][0]).toEqual(m.upsert.mock.calls[0][0]);
  expect(m.upsert.mock.calls[0][0].where.id).toBe(productEventUuid({ userId: "original_payer", event: "payment_succeeded", eventId: "finite:visit:payment_succeeded" }));
});
it("does not capture an old success using the time of a later duplicate or consent regrant", async () => {
  inbox.set("evt_duplicate", event("evt_duplicate", "payment_intent.succeeded", laterAt));
  m.consent.mockResolvedValue({ allowed: true, version: ANALYTICS_CONSENT_VERSION, epoch: "new_epoch", grantedAt: new Date("2026-01-04") });
  await finalizeFinitePaymentAnalytics("evt_duplicate", "visit"); expect(queued.size).toBe(0); expect(inbox.get("evt_duplicate")?.processedAt).toBeInstanceOf(Date);
  expect(m.first).toHaveBeenCalledWith({ where: { objectId: "pi_owned", accountId: null, eventType: "payment_intent.succeeded" }, orderBy: [{ occurredAt: "asc" }, { id: "asc" }], select: { occurredAt: true, stripeMode: true } });
});
it("records at most one failure per economic payment, not per recovery event", async () => {
  inbox.set("evt_first", event("evt_first", "payment_intent.payment_failed"));
  inbox.set("evt_failure_retry", event("evt_failure_retry", "payment_intent.payment_failed", laterAt));
  m.payment.mockResolvedValue({ ...finite(), status: "failed" }); m.retrieve.mockResolvedValue({ ...intent(), status: "requires_payment_method", payment_method: null });
  await finalizeFinitePaymentAnalytics("evt_first", "visit"); await finalizeFinitePaymentAnalytics("evt_failure_retry", "visit");
  expect(queued.size).toBe(1); expect([...queued.values()][0]).toMatchObject({ event: "payment_failed", occurredAt: firstAt });
});
it("does not retroactively record a pre-grant failure on a later failure event", async () => {
  inbox.set("evt_first", event("evt_first", "payment_intent.payment_failed")); inbox.set("evt_later", event("evt_later", "payment_intent.payment_failed", laterAt));
  m.payment.mockResolvedValue({ ...finite(), status: "failed" }); m.retrieve.mockResolvedValue({ ...intent(), status: "requires_payment_method", payment_method: null });
  m.consent.mockResolvedValue({ allowed: true, version: ANALYTICS_CONSENT_VERSION, epoch: "new", grantedAt: new Date("2026-01-04") });
  await finalizeFinitePaymentAnalytics("evt_later", "visit"); expect(queued.size).toBe(0);
});
it("suppresses a late failed event after success instead of relabeling it as success", async () => {
  inbox.set("evt_first", event("evt_first", "payment_intent.payment_failed"));
  await finalizeFinitePaymentAnalytics("evt_first", "visit"); expect(queued.size).toBe(0); expect(m.upsert).not.toHaveBeenCalled(); expect(inbox.get("evt_first")?.processedAt).toBeInstanceOf(Date);
});
it("requires the success inbox type and matching verified outcome, never status alone", async () => {
  m.payment.mockResolvedValue({ ...finite(), status: "failed" }); m.retrieve.mockResolvedValue({ ...intent(), status: "requires_payment_method", payment_method: null });
  await finalizeFinitePaymentAnalytics("evt_first", "visit"); expect(queued.size).toBe(0);
});
it("does not classify requires_action as a failed payment", async () => {
  inbox.set("evt_first", event("evt_first", "payment_intent.requires_action")); await finalizeFinitePaymentAnalytics("evt_first", "visit"); expect(queued.size).toBe(0); expect(m.retrieve).not.toHaveBeenCalled();
});
it.each([{ livemode: true }, { id: "pi_foreign" }, { amount: 10001 }, { customer: "cus_foreign" }, { currency: "eur" }, { metadata: { bundleenVisitId: "foreign", bundleenRecurringChargeId: "recurring_charge" } }])("rejects processor ownership mismatch without processing or collecting %j", async change => {
  m.retrieve.mockResolvedValue({ ...intent(), ...change }); await expect(finalizeFinitePaymentAnalytics("evt_first", "visit")).rejects.toThrow("ownership mismatch");
  expect(queued.size).toBe(0); expect(inbox.get("evt_first")?.processedAt).toBeNull();
});
it("rejects connected-account events instead of attributing a foreign payment", async () => {
  inbox.get("evt_first")!.accountId = "acct_foreign";
  await expect(finalizeFinitePaymentAnalytics("evt_first", "visit")).rejects.toThrow("ownership mismatch"); expect(m.retrieve).not.toHaveBeenCalled(); expect(queued.size).toBe(0);
});
it("withholds outcomes when financial review holds remain", async () => {
  m.payment.mockResolvedValue({ ...finite(), reconciliationHoldReason: "unknown_refund" }); await finalizeFinitePaymentAnalytics("evt_first", "visit"); expect(queued.size).toBe(0);
});
it("suppresses opt-out while still processing the operational event", async () => {
  m.consent.mockResolvedValue({ allowed: false, version: ANALYTICS_CONSENT_VERSION, epoch: "declined", grantedAt: firstAt });
  await finalizeFinitePaymentAnalytics("evt_first", "visit"); expect(queued.size).toBe(0); expect(inbox.get("evt_first")?.processedAt).toBeInstanceOf(Date);
});
it("rolls back the analytics row when processed-marker persistence fails, then retries with the same identity", async () => {
  m.mark.mockRejectedValueOnce(new Error("marker unavailable"));
  await expect(finalizeFinitePaymentAnalytics("evt_first", "visit")).rejects.toThrow("marker unavailable"); expect(queued.size).toBe(0); expect(inbox.get("evt_first")?.processedAt).toBeNull();
  expect(await finalizeFinitePaymentAnalytics("evt_first", "visit")).toBe(1); expect(queued.size).toBe(1); expect(m.upsert.mock.calls[1][0].where).toEqual(m.upsert.mock.calls[0][0].where);
});
it("does not commit a processed marker when transactional enqueue fails", async () => {
  m.upsert.mockRejectedValueOnce(new Error("analytics write failed"));
  await expect(finalizeFinitePaymentAnalytics("evt_first", "visit")).rejects.toThrow("analytics write failed"); expect(inbox.get("evt_first")?.processedAt).toBeNull(); expect(m.mark).not.toHaveBeenCalled();
});
it("leaves the original worker path untouched when analytics is disabled", async () => {
  vi.stubEnv("PRODUCT_ANALYTICS_ENABLED", "0"); expect(await finalizeFinitePaymentAnalytics("evt_first", "visit")).toBeNull(); expect(m.transaction).not.toHaveBeenCalled(); expect(m.retrieve).not.toHaveBeenCalled();
});
it("requires a test key independently of analytics settings", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_forbidden"); await expect(finalizeFinitePaymentAnalytics("evt_first", "visit")).rejects.toThrow("sandbox verification"); expect(m.transaction).not.toHaveBeenCalled();
});
it("enqueues recurring outcomes using frozen payer and agreement context inside the caller transaction", async () => {
  expect(await enqueueVerifiedPaymentOutcome(tx as never, event() as never, { kind: "recurring", payment: recurring() as never }, intent() as never)).toBe(true);
  expect([...queued.values()][0]).toMatchObject({ userId: "original_payer", event: "payment_succeeded", occurredAt: firstAt, properties: { requestId: "frozen_request", communityId: "frozen_community" } });
  expect(m.transaction).not.toHaveBeenCalled(); expect(m.mark).not.toHaveBeenCalled();
  expect(m.upsert.mock.calls[0][0].where.id).toBe(productEventUuid({ userId: "original_payer", event: "payment_succeeded", eventId: "recurring:recurring_charge:payment_succeeded" }));
});
it("refuses recurring failure after any recorded paidAt, even if a stale ledger/status pair says failed", async () => {
  const e = event("evt_first", "payment_intent.payment_failed"); inbox.set(e.id, e);
  await enqueueVerifiedPaymentOutcome(tx as never, e as never, { kind: "recurring", payment: { ...recurring(), status: "failed" } as never }, { ...intent(), status: "requires_payment_method" } as never);
  expect(queued.size).toBe(0);
});
it("does not use a current occupant or a mismatched agreement's context", async () => {
  m.agreement.mockResolvedValue({ requestId: "foreign_request", communityId: "foreign_community" });
  await enqueueVerifiedPaymentOutcome(tx as never, event() as never, { kind: "recurring", payment: recurring() as never }, intent() as never); expect(queued.size).toBe(0);
});
