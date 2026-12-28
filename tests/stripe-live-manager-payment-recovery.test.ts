import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  payment: vi.fn(), current: vi.fn(), attempts: vi.fn(), attempt: vi.fn(), latestAttempt: vi.fn(), createAttempt: vi.fn(),
  raw: vi.fn(), retrieve: vi.fn(), createSetup: vi.fn(), retrieveSetup: vi.fn(), charge: vi.fn(), notify: vi.fn(),
}));
vi.mock("stripe", () => ({ default: class {
  paymentIntents = { retrieve: m.retrieve };
  setupIntents = { create: m.createSetup, retrieve: m.retrieveSetup };
} }));
vi.mock("@/lib/server/stripe-test-payments", () => ({ chargeStripeTestVisit: m.charge }));
vi.mock("@/lib/server/stripe-test-payment-notifications", () => ({ notifyStripeTestPaymentProblem: m.notify }));
vi.mock("@/lib/server/db", () => {
  const tx = {
    $queryRaw: m.raw,
    stripeTestPayment: { findUnique: m.payment, findUniqueOrThrow: m.current },
    stripeTestPaymentAttempt: { findMany: m.attempts, findUnique: m.attempt, findFirst: m.latestAttempt, create: m.createAttempt },
  };
  return { db: { ...tx, $transaction: async (fn: (value: typeof tx) => unknown) => fn(tx) } };
});
import { getStripeTestPaymentRecovery, startStripeTestPaymentRecovery, retryStripeTestPayment } from "@/lib/server/stripe-test-payment-recovery";

const payment = { stripeMode: "live", visitId: "visit", residentUserId: "payer", stripePaymentIntentId: "pi_owned", amountCents: 1000, currency: "usd", customerId: "cus_owned", paymentMethodId: "pm_original", termsToken: "accepted-terms" };
const intent = { id: "pi_owned", livemode: true, amount: 1000, currency: "usd", customer: "cus_owned", payment_method: "pm_original", metadata: { bundleenVisitId: "visit" }, status: "requires_payment_method", client_secret: "pi_owned_secret_fixture" };
const method = { id: "pm_replacement", livemode: true, customer: "cus_owned", card: { brand: "visa", last4: "4242" } };
const setup = { id: "seti_owned", livemode: true, customer: "cus_owned", status: "succeeded", client_secret: "seti_owned_secret_fixture", payment_method: method,
  metadata: { bundleenVisitId: "visit", bundleenRecoveryAttemptId: "attempt", bundleenTermsToken: "accepted-terms" } };

beforeEach(() => {
 for (const [key,value] of Object.entries({STRIPE_MODE:"live",NEXT_PUBLIC_STRIPE_MODE:"live",STRIPE_PAYMENTS_ENABLED:"1",STRIPE_SECRET_KEY:"sk_live_fixture",NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:"pk_live_fixture",STRIPE_WEBHOOK_SECRET:"whsec_platform",STRIPE_CONNECT_WEBHOOK_SECRET:"whsec_connect",STRIPE_APP_URL:"https://preview.example.invalid"}))vi.stubEnv(key,value);
  vi.resetAllMocks();
  vi.stubEnv("STRIPE_TEST_PAYMENTS", "0"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  m.payment.mockResolvedValue({ ...payment }); m.current.mockResolvedValue({ ...payment });
  m.attempts.mockResolvedValue([]); m.attempt.mockResolvedValue(null); m.latestAttempt.mockResolvedValue(null);
  m.retrieve.mockResolvedValue({ ...intent }); m.createSetup.mockResolvedValue({ ...setup });
  m.retrieveSetup.mockResolvedValue({ ...setup });
});
afterEach(() => vi.unstubAllEnvs());

it.each(["get", "start", "retry"])("%s denies another resident before any Stripe read or write", async action => {
  const operation = action === "get" ? getStripeTestPaymentRecovery("other-resident", "visit") :
    action === "start" ? startStripeTestPaymentRecovery("other-resident", "visit", "attempt") :
      retryStripeTestPayment("other-resident", "visit", "attempt", "seti_owned");
  await expect(operation).rejects.toMatchObject({ status: 404 });
  expect(m.retrieve).not.toHaveBeenCalled(); expect(m.createSetup).not.toHaveBeenCalled();
  expect(m.retrieveSetup).not.toHaveBeenCalled(); expect(m.createAttempt).not.toHaveBeenCalled(); expect(m.charge).not.toHaveBeenCalled();
});

it.each(["succeeded", "processing", "requires_payment_method", "canceled"])("does not expose a client secret for %s", async status => {
  m.retrieve.mockResolvedValue({ ...intent, status });
  await expect(getStripeTestPaymentRecovery("payer", "visit")).resolves.toEqual({ amountCents: 1000, currency: "usd", status });
});

it("exposes only the owned existing intent's action secret and rechecks ownership after Stripe", async () => {
  m.retrieve.mockResolvedValue({ ...intent, status: "requires_action" });
  await expect(getStripeTestPaymentRecovery("payer", "visit")).resolves.toEqual({ amountCents: 1000, currency: "usd", status: "requires_action", clientSecret: intent.client_secret });
  m.payment.mockResolvedValueOnce(payment).mockResolvedValueOnce({ ...payment, residentUserId: "someone-else" });
  await expect(getStripeTestPaymentRecovery("payer", "visit")).rejects.toMatchObject({ status: 404 });
});

it.each([
  { livemode: false }, { id: "pi_other" }, { amount: 1001 }, { currency: "eur" },
  { customer: "cus_other" }, { metadata: { bundleenVisitId: "other" } }, { payment_method: "pm_unbound" },
])("rejects mismatched remote payment identity %j", async change => {
  m.retrieve.mockResolvedValue({ ...intent, ...change });
  await expect(getStripeTestPaymentRecovery("payer", "visit")).rejects.toMatchObject({ status: 409 });
});

it("disabled live mode blocks before Stripe calls",async()=>{vi.stubEnv("STRIPE_PAYMENTS_ENABLED","0");await expect(getStripeTestPaymentRecovery("payer","visit")).rejects.toMatchObject({status:503});expect(m.retrieve).not.toHaveBeenCalled();});

it("rejects persisted sandbox payment before Stripe calls",async()=>{m.payment.mockResolvedValue({...payment,stripeMode:"test"});await expect(getStripeTestPaymentRecovery("payer","visit")).rejects.toMatchObject({status:409});expect(m.retrieve).not.toHaveBeenCalled();});

it("starts and confirms live replacement card recovery",async()=>{await startStripeTestPaymentRecovery("payer","visit","attempt");expect(m.createSetup.mock.calls[0][0].customer).toBe("cus_owned");await retryStripeTestPayment("payer","visit","attempt","seti_owned");expect(m.createAttempt).toHaveBeenCalled();expect(m.charge).toHaveBeenCalledWith("visit");});
