import Stripe from "stripe";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("@/lib/server/referral-credits",()=>({reserveReferralCredit:vi.fn().mockResolvedValue(null),recordReferralPaymentSuccess:vi.fn(),recordReferralPaymentRefund:vi.fn()}));
const m = vi.hoisted(() => ({ attempts: vi.fn(), provider: vi.fn(), read: vi.fn(), update: vi.fn(), updateMany: vi.fn(), consent: vi.fn(), visit: vi.fn(), create: vi.fn(), retrieve: vi.fn(), confirm: vi.fn(), raw: vi.fn() }));
vi.mock("stripe", () => ({ default: class { static errors = { StripeCardError: class extends Error {} }; paymentIntents = { create: m.create, retrieve: m.retrieve, confirm: m.confirm }; } }));
vi.mock("@/lib/server/db", () => {
  const tx = { stripeTestPaymentAttempt: { findMany: m.attempts }, user: { findUnique: m.provider }, $queryRaw: m.raw, stripeTestPayment: { findUnique: m.read, findUniqueOrThrow: m.read, update: m.update, updateMany: m.updateMany }, visitBillingConsent: { findUnique: m.consent }, serviceVisit: { findUnique: m.visit } };
  return { db: { ...tx, $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) } };
});
import { chargeStripeTestVisit } from "@/lib/server/stripe-test-payments";
const payment = { stripeMode: "live", providerUserId: "provider", providerAccountId: "acct_fixture", visitId: "visit", requestId: "request", agreementId: "agreement", unitId: "unit", residentUserId: "payer", amountCents: 1000, currency: "usd", customerId: "cus_fixture", paymentMethodId: "pm_fixture", termsToken: "terms", stripePaymentIntentId: "pi_fixture", status: "pending" };
const intent = { id: "pi_fixture", livemode: true, status: "requires_confirmation", amount: 1000, currency: "usd", customer: "cus_fixture", payment_method: "pm_fixture", metadata: { bundleenVisitId: "visit" }, latest_charge: null };
beforeEach(() => {
 for (const [key,value] of Object.entries({STRIPE_MODE:"live",NEXT_PUBLIC_STRIPE_MODE:"live",STRIPE_PAYMENTS_ENABLED:"1",STRIPE_SECRET_KEY:"sk_live_fixture",NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:"pk_live_fixture",STRIPE_WEBHOOK_SECRET:"whsec_platform",STRIPE_CONNECT_WEBHOOK_SECRET:"whsec_connect",STRIPE_APP_URL:"https://preview.example.invalid"}))vi.stubEnv(key,value);
  vi.resetAllMocks(); vi.stubEnv("STRIPE_TEST_PAYMENTS", "0"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  m.attempts.mockResolvedValue([]);
  m.provider.mockResolvedValue({ role: "provider", providerProfile: { accountStatus: "active", stripeLiveAccountId: "acct_fixture", stripeLivePayoutStatus: "active" } });
  m.read.mockResolvedValue(payment); m.retrieve.mockResolvedValue(intent);
  m.confirm.mockResolvedValue({ ...intent, status: "succeeded", latest_charge: "ch_fixture" });
  m.consent.mockResolvedValue({ stripeMode: "live", termsToken: "terms", testCard: { stripeMode: "live", customerId: "cus_fixture", paymentMethodId: "pm_fixture" } });
  m.visit.mockResolvedValue({ status: "completed", occurrence: { agreement: { stripeMode: "live", status: "active", request: { stripeMode: "live", status: "in_progress" } } } });
});
afterEach(() => vi.unstubAllEnvs());
it("confirms only the persisted intent and snapshots success", async () => {
  await chargeStripeTestVisit("visit");
  expect(m.create).not.toHaveBeenCalled();
  expect(m.confirm).toHaveBeenCalledWith("pi_fixture", { off_session: true }, { idempotencyKey: "charge_visit_visit" });
  expect(m.update).toHaveBeenCalledWith({ where: { visitId: "visit" }, data: { status: "succeeded", stripeChargeId: "ch_fixture", failureCode: null } });
});

it("disabled live mode blocks before Stripe calls",async()=>{vi.stubEnv("STRIPE_PAYMENTS_ENABLED","0");await expect(chargeStripeTestVisit("visit")).rejects.toMatchObject({status:503});expect(m.confirm).not.toHaveBeenCalled();});

it("rejects persisted sandbox payment before Stripe calls",async()=>{m.read.mockResolvedValue({...payment,stripeMode:"test"});await expect(chargeStripeTestVisit("visit")).rejects.toMatchObject({status:409});expect(m.confirm).not.toHaveBeenCalled();});
