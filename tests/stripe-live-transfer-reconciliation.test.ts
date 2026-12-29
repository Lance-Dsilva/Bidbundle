import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  read: vi.fn(), update: vi.fn(), updateMany: vi.fn(), pending: vi.fn(), events: vi.fn(),
  attempts: vi.fn(), consent: vi.fn(), visit: vi.fn(), provider: vi.fn(), claim: vi.fn(), refund: vi.fn(),
  create: vi.fn(), retrieve: vi.fn(), confirm: vi.fn(), charge: vi.fn(), account: vi.fn(), transfer: vi.fn(), list: vi.fn(),
  outboxCandidates: vi.fn(), outboxClaim: vi.fn(), outboxUpdate: vi.fn(),
}));
vi.mock("stripe", () => ({ default: class {
  static errors = { StripeCardError: class extends Error {} };
  paymentIntents = { create: m.create, retrieve: m.retrieve, confirm: m.confirm };
  charges = { retrieve: m.charge }; accounts = { retrieve: m.account };
  transfers = { create: m.transfer, list: m.list };
} }));
vi.mock("@/lib/server/db", () => {
  const tx = { $queryRaw: vi.fn(), stripeTestPayment: { findUnique: m.read, findUniqueOrThrow: m.read, findMany: m.pending, update: m.update, updateMany: m.updateMany },
    stripeTestEvent: { findMany: m.events }, stripeTestPaymentAttempt: { findMany: m.attempts }, visitBillingConsent: { findUnique: m.consent },
    serviceVisit: { findUnique: m.visit }, user: { findUnique: m.provider }, serviceQualityClaim: { findFirst: m.claim }, stripeTestRefund: { findFirst: m.refund } };
  return { db: { ...tx, $queryRaw: m.outboxCandidates,
    outboxEvent: { updateMany: m.outboxClaim, update: m.outboxUpdate },
    $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) } };
});
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/server/email", () => ({ getEmailProvider: vi.fn() }));
vi.mock("@/lib/server/referral-credits", () => ({ reserveReferralCredit: vi.fn(), recordReferralPaymentSuccess: vi.fn() }));
vi.mock("@/lib/server/stripe-test-payment-notifications", () => ({ notifyStripeTestPaymentProblem: vi.fn() }));
vi.mock("@/lib/server/product-analytics-payments", () => ({ finalizeFinitePaymentAnalytics: vi.fn() }));
vi.mock("@/lib/server/recurring-financial-events", () => ({ reconcileRecurringFinancialEvent: vi.fn() }));
vi.mock("@/lib/server/stripe-financial-events", () => ({ FINANCIAL_EVENT_TYPES: [], reconcileStripeFinancialEvent: vi.fn() }));
import { chargeStripeTestVisit } from "@/lib/server/stripe-test-payments";
import { reconcileStripeTestPayments } from "@/lib/server/stripe-test-reconciliation";
import { deliverPendingOutbox } from "@/lib/server/notifications";
import { buildStripeTestChargeIntent } from "@/lib/stripe-test-charge-intent";

const initial = { stripeMode: "live", visitId: "visit", requestId: "request", agreementId: "agreement", unitId: "unit", residentUserId: "payer", providerUserId: "provider", providerAccountId: "acct_live", customerId: "cus_live", paymentMethodId: "pm_live", termsToken: "terms", amountCents: 11000, providerAmountCents: 10000, platformFeeCents: 1000, hoaShareCents: 0, referralCreditCents: 0, amountRefundedCents: 0, providerReversedCents: 0, currency: "usd", stripePaymentIntentId: "pi_live", stripeChargeId: null as string | null, stripeTransferId: null as string | null, transferAttemptedAt: null as Date | null, status: "pending", updatedAt: new Date(0) };
let row: typeof initial;
const intent = { id: "pi_live", livemode: true, status: "requires_confirmation", amount: 11000, currency: "usd", customer: "cus_live", payment_method: "pm_live", metadata: { bundleenVisitId: "visit" }, latest_charge: null };
beforeEach(() => {
  vi.resetAllMocks();
  for (const [key, value] of Object.entries({ STRIPE_MODE: "live", NEXT_PUBLIC_STRIPE_MODE: "live", STRIPE_PAYMENTS_ENABLED: "1", STRIPE_SECRET_KEY: "sk_live_fixture", NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_fixture", STRIPE_WEBHOOK_SECRET: "whsec_platform", STRIPE_CONNECT_WEBHOOK_SECRET: "whsec_connect", STRIPE_TEST_TRANSFERS: "0", STRIPE_TEST_PAYMENTS: "0", REFERRAL_CREDITS: "0" })) vi.stubEnv(key, value);
  row = { ...initial };
  m.read.mockImplementation(async () => ({ ...row }));
  m.update.mockImplementation(async ({ data }) => Object.assign(row, data));
  m.updateMany.mockImplementation(async ({ data }) => { Object.assign(row, data); return { count: 1 }; });
  // Stateful query model: the production selector must ask for settled, untransferred rows in the current mode.
  m.pending.mockImplementation(async ({ where }) => where.stripeMode === row.stripeMode && where.status.in.includes(row.status) && (!('stripeTransferId' in where) || row.stripeTransferId === where.stripeTransferId) ? [{ visitId: row.visitId }] : []);
  m.events.mockResolvedValue([]); m.attempts.mockResolvedValue([]); m.claim.mockResolvedValue(null); m.refund.mockResolvedValue(null);
  m.retrieve.mockResolvedValue(intent); m.confirm.mockResolvedValue({ ...intent, status: "succeeded", latest_charge: "ch_live" });
  m.consent.mockResolvedValue({ stripeMode: "live", termsToken: "terms", testCard: { stripeMode: "live", customerId: "cus_live", paymentMethodId: "pm_live" } });
  m.visit.mockResolvedValue({ status: "completed", occurrence: { agreement: { status: "active", request: { status: "in_progress" } } } });
  m.provider.mockResolvedValue({ role: "provider", providerProfile: { accountStatus: "active", stripeLiveAccountId: "acct_live", stripeLivePayoutStatus: "active", stripeTestAccountId: "acct_must_not_use" } });
  m.charge.mockResolvedValue({ livemode: true, paid: true, disputed: false, amount_refunded: 0, amount: 11000, amount_captured: 11000, currency: "usd", payment_intent: "pi_live", customer: "cus_live" });
  m.account.mockResolvedValue({ metadata: { bundleenProviderUserId: "provider" }, payouts_enabled: true, capabilities: { transfers: "active" } });
  m.transfer.mockResolvedValue({ id: "tr_live", livemode: true, amount: 10000, currency: "usd", destination: "acct_live", source_transaction: "ch_live" });
  m.list.mockResolvedValue({ data: [], has_more: false });
});
afterEach(() => vi.unstubAllEnvs());
it("charges a completed visit and durably transfers its provider share exactly once on job retry", async () => {
  await chargeStripeTestVisit("visit");
  expect(row.status).toBe("succeeded");
  await reconcileStripeTestPayments();
  await reconcileStripeTestPayments();
  await chargeStripeTestVisit("visit");
  expect(m.confirm).toHaveBeenCalledTimes(1);
  expect(m.transfer).toHaveBeenCalledTimes(1);
  expect(m.transfer).toHaveBeenCalledWith(expect.objectContaining({ amount: 10000, source_transaction: "ch_live", destination: "acct_live" }), { idempotencyKey: "transfer_visit_visit" });
  expect(row.stripeTransferId).toBe("tr_live");
});
it("recovers a settled row after the charging worker exits before payout", async () => {
  Object.assign(row, { status: "succeeded", stripeChargeId: "ch_live" });
  await reconcileStripeTestPayments();
  expect(m.confirm).not.toHaveBeenCalled(); expect(row.stripeTransferId).toBe("tr_live");
});
it("keeps an uncertain transfer retryable and recovers its identity without creating another", async () => {
  Object.assign(row, { status: "succeeded", stripeChargeId: "ch_live" });
  m.transfer.mockRejectedValueOnce(new Error("response lost"));
  expect((await reconcileStripeTestPayments()).failed).toBe(1);
  expect(row.transferAttemptedAt).toBeInstanceOf(Date);
  m.list.mockResolvedValue({ has_more: false, data: [{ id: "tr_live", livemode: true, amount: 10000, amount_reversed: 0, currency: "usd", destination: "acct_live", source_transaction: "ch_live", metadata: { bundleenVisitId: "visit" } }] });
  await reconcileStripeTestPayments();
  expect(m.transfer).toHaveBeenCalledTimes(1); expect(row.stripeTransferId).toBe("tr_live");
});
it.each(["claim", "refund"])("retains %s payout protection and rotates blocked work behind newer rows", async guard => {
  Object.assign(row, { status: "succeeded", stripeChargeId: "ch_live" });
  m[guard as "claim" | "refund"].mockResolvedValue({ id: "blocked" });
  expect((await reconcileStripeTestPayments()).failed).toBe(1);
  expect(m.transfer).not.toHaveBeenCalled(); expect(row.transferAttemptedAt).toBeNull();
  expect(row.updatedAt.getTime()).toBeGreaterThan(0);
});
it("does not select historical sandbox payment rows", async () => {
  Object.assign(row, { stripeMode: "test", status: "succeeded", stripeChargeId: "ch_test" });
  await reconcileStripeTestPayments(); expect(m.transfer).not.toHaveBeenCalled();
});
it("disabled live payments perform no processor operation", async () => {
  vi.stubEnv("STRIPE_PAYMENTS_ENABLED", "0");
  await expect(reconcileStripeTestPayments()).rejects.toMatchObject({ status: 503 });
  expect(m.pending).not.toHaveBeenCalled(); expect(m.transfer).not.toHaveBeenCalled();
});
it("does not transfer a declined resident charge", async () => {
  m.confirm.mockResolvedValue({ ...intent, status: "requires_payment_method", latest_charge: null });
  await chargeStripeTestVisit("visit");
  expect(row.status).toBe("failed");
  await reconcileStripeTestPayments();
  expect(m.transfer).not.toHaveBeenCalled();
});
it("blocks a financial reconciliation hold without creating a payout", async () => {
  Object.assign(row, { status: "succeeded", stripeChargeId: "ch_live", reconciliationHoldReason: "unknown_refund" });
  expect((await reconcileStripeTestPayments()).failed).toBe(1);
  expect(m.transfer).not.toHaveBeenCalled(); expect(row.transferAttemptedAt).toBeNull();
});
it("bounds and orders payout recovery independently of pending charge recovery", async () => {
  Object.assign(row, { status: "succeeded", stripeChargeId: "ch_live" });
  await reconcileStripeTestPayments(999);
  expect(m.pending).toHaveBeenCalledWith({
    where: { stripeMode: "live", status: { in: ["succeeded", "partially_refunded"] }, stripeTransferId: null, stripePaymentIntentId: { not: null }, stripeChargeId: { not: null } },
    orderBy: [{ updatedAt: "asc" }, { visitId: "asc" }], take: 50, select: { visitId: true },
  });
});
it("delivers the completed-visit outbox command through charging and one provider transfer", async () => {
  const command = buildStripeTestChargeIntent({ visitId: "visit", status: "completed", communityType: "hoa", requestKind: "optional_group" }, "1");
  expect(command).not.toBeNull();
  m.outboxCandidates.mockResolvedValue([{ id: "outbox-charge", attempts: 0, ...command }]);
  m.outboxClaim.mockResolvedValue({ count: 1 }); m.outboxUpdate.mockResolvedValue({});
  expect(await deliverPendingOutbox()).toEqual({ claimed: 1, delivered: 1, failed: 0 });
  expect(row.status).toBe("succeeded");
  expect(m.outboxUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "delivered" }) }));
  // A duplicate command and later reconciliation jobs reuse the persisted
  // payment and transfer identities, never creating a second money movement.
  await deliverPendingOutbox();
  await reconcileStripeTestPayments();
  await reconcileStripeTestPayments();
  expect(m.confirm).toHaveBeenCalledTimes(1); expect(m.transfer).toHaveBeenCalledTimes(1);
  expect(row.stripeTransferId).toBe("tr_live");
});
