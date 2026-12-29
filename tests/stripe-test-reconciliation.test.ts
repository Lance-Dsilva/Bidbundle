import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ notify: vi.fn(), events: vi.fn(), mark: vi.fn(), payment: vi.fn(), pending: vi.fn(), profile: vi.fn(), charge: vi.fn(), refresh: vi.fn(), finalize: vi.fn() }));
vi.mock("@/lib/server/product-analytics-payments", () => ({ finalizeFinitePaymentAnalytics: m.finalize, enqueueVerifiedPaymentOutcome: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: { stripeTestEvent: { findMany: m.events, updateMany: m.mark }, stripeTestPayment: { findUnique: m.payment, findMany: m.pending }, providerProfile: { findUnique: m.profile } } }));
vi.mock("@/lib/server/stripe-test-payments", () => ({ chargeStripeTestVisit: m.charge }));
vi.mock("@/lib/server/stripe-test-connect", () => ({ refreshStripeTestPayouts: m.refresh }));
vi.mock("@/lib/server/stripe-test-payment-notifications", () => ({ notifyStripeTestPaymentProblem: m.notify }));
import { reconcileStripeTestPayments } from "@/lib/server/stripe-test-reconciliation";
beforeEach(() => { vi.resetAllMocks(); vi.stubEnv("STRIPE_TEST_PAYMENTS", "1"); vi.stubEnv("STRIPE_TEST_CONNECT", "1"); m.events.mockResolvedValue([]); m.pending.mockResolvedValue([]); m.mark.mockResolvedValue({ count: 1 }); m.finalize.mockResolvedValue(null); });
afterEach(() => vi.unstubAllEnvs());
it("does no work when both test features are disabled", async () => {
  vi.stubEnv("STRIPE_TEST_PAYMENTS", "0"); vi.stubEnv("STRIPE_TEST_CONNECT", "0");
  expect(await reconcileStripeTestPayments()).toEqual({ processed: 0, refreshed: 0, failed: 0 }); expect(m.events).not.toHaveBeenCalled();
});
it("uses an owned payment reference and leaves failures retryable", async () => {
  m.events.mockResolvedValue([{ id: "evt_1", eventType: "payment_intent.succeeded", objectId: "pi_owned", accountId: null }]);
  m.payment.mockResolvedValue({ visitId: "visit" }); m.charge.mockRejectedValueOnce(new Error("timeout"));
  expect((await reconcileStripeTestPayments()).failed).toBe(1); expect(m.mark).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ attempts: { increment: 1 } }) }));
  expect((await reconcileStripeTestPayments()).processed).toBe(1); expect(m.charge).toHaveBeenCalledWith("visit");
});
it("never creates a payment from an unrelated signed Stripe fixture", async () => {
  m.events.mockResolvedValue([{ id: "evt_1", eventType: "payment_intent.succeeded", objectId: "pi_unknown", accountId: null }]);
  m.payment.mockResolvedValue(null);
  expect((await reconcileStripeTestPayments()).processed).toBe(1); expect(m.charge).not.toHaveBeenCalled();
});
it("checks Connect envelope identity and refreshes only the owning provider", async () => {
  m.events.mockResolvedValue([{ id: "evt_1", eventType: "account.updated", objectId: "acct_owned", accountId: "acct_owned" }]);
  m.profile.mockResolvedValue({ userId: "provider" });
  await reconcileStripeTestPayments(); expect(m.refresh).toHaveBeenCalledWith("provider");
  m.events.mockResolvedValue([{ id: "evt_2", eventType: "account.updated", objectId: "acct_other", accountId: "acct_owned" }]);
  expect((await reconcileStripeTestPayments()).failed).toBe(1); expect(m.refresh).toHaveBeenCalledTimes(1);
});
it("recovers pending intent state without requiring another webhook", async () => {
  m.pending.mockResolvedValue([{ visitId: "visit" }]);
  expect((await reconcileStripeTestPayments(999)).refreshed).toBe(1);
  expect(m.pending).toHaveBeenCalledWith(expect.objectContaining({ take: 50 })); expect(m.charge).toHaveBeenCalledWith("visit");
});

it("leaves failed notification delivery retryable without losing the payment event", async () => {
  m.events.mockResolvedValue([{ id: "evt_1", eventType: "payment_intent.payment_failed", objectId: "pi_owned", accountId: null }]);
  m.payment.mockResolvedValue({ visitId: "visit" }); m.notify.mockRejectedValueOnce(new Error("queue unavailable"));
  expect((await reconcileStripeTestPayments()).failed).toBe(1); expect(m.mark).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ attempts: { increment: 1 } }) }));
  expect((await reconcileStripeTestPayments()).processed).toBe(1);
});
it("uses the atomic analytics finalizer after financial reconciliation without marking a second time", async () => {
  m.events.mockResolvedValue([{ id: "evt_1", eventType: "payment_intent.succeeded", objectId: "pi_owned", accountId: null }]);
  m.payment.mockResolvedValue({ visitId: "visit" }); m.finalize.mockResolvedValue(1);
  expect((await reconcileStripeTestPayments()).processed).toBe(1);
  expect(m.finalize).toHaveBeenCalledWith("evt_1", "visit");
  expect(m.charge.mock.invocationCallOrder[0]).toBeLessThan(m.finalize.mock.invocationCallOrder[0]);
  expect(m.notify.mock.invocationCallOrder[0]).toBeLessThan(m.finalize.mock.invocationCallOrder[0]);
  expect(m.mark).not.toHaveBeenCalled();
});
it("leaves enqueue failure retryable without separately committing a processed marker", async () => {
  m.events.mockResolvedValue([{ id: "evt_1", eventType: "payment_intent.succeeded", objectId: "pi_owned", accountId: null }]);
  m.payment.mockResolvedValue({ visitId: "visit" }); m.finalize.mockRejectedValue(new Error("analytics unavailable"));
  expect((await reconcileStripeTestPayments()).failed).toBe(1);
  expect(m.mark).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ attempts: { increment: 1 } }) }));
  expect(m.mark.mock.calls.some(([arg]) => "processedAt" in arg.data)).toBe(false);
});
it("starts no payment beyond the first three once its time is up", async () => {
  m.pending.mockResolvedValue(["a", "b", "c", "d", "e"].map((visitId) => ({ visitId })));
  expect((await reconcileStripeTestPayments(50, Date.now() - 1)).refreshed).toBe(3);
  expect((await reconcileStripeTestPayments(50, Date.now() + 60_000)).refreshed).toBe(5);
});
