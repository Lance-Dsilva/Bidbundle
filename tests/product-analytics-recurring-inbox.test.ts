import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ event: vi.fn(), owner: vi.fn(), transaction: vi.fn(), lock: vi.fn(), record: vi.fn(), client: vi.fn(), retrieve: vi.fn(), charge: vi.fn(), row: vi.fn(), update: vi.fn(), observation: vi.fn(), mark: vi.fn(), first: vi.fn(), agreement: vi.fn(), request: vi.fn(), consent: vi.fn(), upsert: vi.fn(), query: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: { stripeTestEvent: { findUniqueOrThrow: m.event }, recurringCharge: { findUnique: m.owner }, $transaction: m.transaction } }));
vi.mock("@/lib/server/recurring-payments", () => ({ lockRecurringCharge: m.lock, recordRecurringIntent: m.record, recurringTestClient: m.client }));
vi.mock("@/lib/server/recurring-refunds", () => ({ recordRecurringRefundSnapshot: vi.fn() }));
import { reconcileRecurringFinancialEvent } from "@/lib/server/recurring-financial-events";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";
const occurredAt = new Date("2026-01-02"), later = new Date("2026-01-05");
function event(id = "evt_first", eventType = "payment_intent.succeeded", time = occurredAt) { return { id, eventType, objectId: "pi_owned", accountId: null, processedAt: null as Date | null, occurredAt: time }; }
function payment() { return { id: "charge", payerUserId: "original_payer", agreementId: "agreement", communityId: "community", customerId: "cus_private", paymentMethodId: "pm_private", receiptEmail: "private@example.invalid", stripePaymentIntentId: "pi_owned", stripeChargeId: "ch_owned", stripeTransferId: null, status: "succeeded", amountCents: 10000, currency: "usd", reconciliationHoldReason: null, observedRefundedCents: 0, refundedCents: 0, observedReversedCents: 0, providerReversedCents: 0, paidAt: occurredAt as Date | null }; }
const tx = { $queryRaw: m.query, stripeTestEvent: { findUniqueOrThrow: m.event, findFirst: m.first, update: m.mark }, recurringCharge: { update: m.update, findUniqueOrThrow: m.row }, recurringFinancialObservation: { create: m.observation }, serviceAgreement: { findUnique: m.agreement }, hoaServiceRequest: { findUnique: m.request }, productAnalyticsConsent: { findUnique: m.consent }, productAnalyticsEvent: { upsert: m.upsert } };
let inbox: Map<string, ReturnType<typeof event>>, queue: Map<string, unknown>, observations: Set<string>, ledger: ReturnType<typeof payment>;
beforeEach(() => {
  vi.resetAllMocks(); for (const [name, value] of Object.entries({ RECURRING_TEST_PAYMENTS: "1", RECURRING_PLANS: "1", STRIPE_TEST_PAYMENTS: "1", PRODUCT_ANALYTICS_ENABLED: "1", POSTHOG_PROJECT_KEY: "phc_fixture", POSTHOG_HOST: "https://us.i.posthog.com" })) vi.stubEnv(name, value);
  inbox = new Map([["evt_first", event()]]); queue = new Map(); observations = new Set(); ledger = payment();
  m.client.mockReturnValue({ paymentIntents: { retrieve: m.retrieve }, charges: { retrieve: m.charge } });
  m.retrieve.mockResolvedValue({ id: "pi_owned", livemode: false, amount: 10000, currency: "usd", customer: "cus_private", receipt_email: "private@example.invalid", status: "succeeded", metadata: { bundleenRecurringChargeId: "charge" } });
  m.charge.mockResolvedValue({ id: "ch_owned", livemode: false, amount: 10000, currency: "usd", customer: "cus_private", payment_intent: "pi_owned", disputed: false, amount_refunded: 0 });
  m.event.mockImplementation(async ({ where }) => structuredClone(inbox.get(where.id)));
  m.owner.mockImplementation(async ({ where }) => where.stripePaymentIntentId === ledger.stripePaymentIntentId ? structuredClone(ledger) : null);
  m.lock.mockImplementation(async () => structuredClone(ledger)); m.record.mockImplementation(async () => structuredClone(ledger));
  m.row.mockImplementation(async () => structuredClone(ledger)); m.update.mockImplementation(async ({ data }) => Object.assign(ledger, data));
  m.first.mockImplementation(async ({ where }) => [...inbox.values()].filter(e => e.objectId === where.objectId && e.eventType === where.eventType && e.accountId === where.accountId).sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())[0] ?? null);
  m.agreement.mockResolvedValue({ requestId: "request", communityId: "community" }); m.request.mockResolvedValue({ id: "request", communityId: "community", category: "landscaping" });
  m.consent.mockResolvedValue({ allowed: true, version: ANALYTICS_CONSENT_VERSION, epoch: "epoch", grantedAt: new Date("2026-01-01") });
  m.observation.mockImplementation(async ({ data }) => { if (observations.has(data.eventId)) throw new Error("duplicate observation"); observations.add(data.eventId); });
  m.upsert.mockImplementation(async ({ where, create }) => { if (!queue.has(where.id)) queue.set(where.id, structuredClone(create)); });
  m.mark.mockImplementation(async ({ where, data }) => Object.assign(inbox.get(where.id)!, data));
  m.transaction.mockImplementation(async callback => {
    const before = { inbox: structuredClone(inbox), queue: structuredClone(queue), observations: structuredClone(observations), ledger: structuredClone(ledger) };
    try { return await callback(tx); } catch (e) { ({ inbox, queue, observations, ledger } = before); throw e; }
  });
});
afterEach(() => vi.unstubAllEnvs());
it("atomically enqueues within the recurring observation transaction before the inbox marker", async () => {
  expect(await reconcileRecurringFinancialEvent("evt_first")).toBe(true);
  expect(queue.size).toBe(1); expect([...queue.values()][0]).toMatchObject({ userId: "original_payer", event: "payment_succeeded", occurredAt });
  expect(m.upsert.mock.invocationCallOrder[0]).toBeLessThan(m.mark.mock.invocationCallOrder[0]);
  expect(m.transaction).toHaveBeenCalledOnce(); expect(observations.size).toBe(1); expect(inbox.get("evt_first")?.processedAt).toBeInstanceOf(Date);
});
it("rolls back observation, analytics and marker together when marker persistence fails", async () => {
  m.mark.mockRejectedValueOnce(new Error("marker failed")); await expect(reconcileRecurringFinancialEvent("evt_first")).rejects.toThrow("marker failed");
  expect(queue.size).toBe(0); expect(observations.size).toBe(0); expect(inbox.get("evt_first")?.processedAt).toBeNull();
  await reconcileRecurringFinancialEvent("evt_first"); expect(queue.size).toBe(1); expect(observations.size).toBe(1);
});
it("leaves the event and financial observation retryable when analytics enqueue fails", async () => {
  m.upsert.mockRejectedValueOnce(new Error("analytics failed")); await expect(reconcileRecurringFinancialEvent("evt_first")).rejects.toThrow("analytics failed");
  expect(inbox.get("evt_first")?.processedAt).toBeNull(); expect(observations.size).toBe(0); expect(m.mark).not.toHaveBeenCalled();
});
it("deduplicates identical processing and distinct processor event IDs for one recurring charge", async () => {
  await reconcileRecurringFinancialEvent("evt_first"); await reconcileRecurringFinancialEvent("evt_first");
  inbox.set("evt_duplicate", event("evt_duplicate", "payment_intent.succeeded", later)); await reconcileRecurringFinancialEvent("evt_duplicate");
  expect(queue.size).toBe(1); expect(observations.size).toBe(2); expect(m.upsert.mock.calls[1][0]).toEqual(m.upsert.mock.calls[0][0]);
});
it("suppresses a late failed inbox event after the recurring charge succeeded", async () => {
  inbox.set("evt_first", event("evt_first", "payment_intent.payment_failed")); await reconcileRecurringFinancialEvent("evt_first");
  expect(queue.size).toBe(0); expect(inbox.get("evt_first")?.processedAt).toBeInstanceOf(Date);
});
it("does not replay an old success into a later consent grant", async () => {
  inbox.set("evt_duplicate", event("evt_duplicate", "payment_intent.succeeded", later));
  m.consent.mockResolvedValue({ allowed: true, version: ANALYTICS_CONSENT_VERSION, epoch: "new", grantedAt: new Date("2026-01-04") });
  await reconcileRecurringFinancialEvent("evt_duplicate"); expect(queue.size).toBe(0);
});
it("does not collect unowned processor events", async () => {
  m.owner.mockResolvedValue(null); expect(await reconcileRecurringFinancialEvent("evt_first")).toBe(false); expect(m.transaction).not.toHaveBeenCalled(); expect(queue.size).toBe(0);
});
