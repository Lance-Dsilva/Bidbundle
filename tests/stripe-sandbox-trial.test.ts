import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ user: vi.fn(), create: vi.fn(), retrieve: vi.fn(), construct: vi.fn() }));
vi.mock("stripe", () => ({ default: class { constructor(...args: unknown[]) { m.construct(...args); } checkout = { sessions: { create: m.create, retrieve: m.retrieve } }; } }));
vi.mock("@/lib/server/db", () => ({ db: { user: { findUnique: m.user } } }));
import { createSandboxTrial, getSandboxTrial, sandboxTrialEnabled, prepareSandboxTrial, type SandboxTrialRequest } from "@/lib/server/stripe-sandbox-trial";
let requestId: string;
let signedAttempt: SandboxTrialRequest;
const ownerHash = createHash("sha256").update("sandbox-trial-owner:verified-user").digest("hex");
function session() { return { id: "cs_test_example", livemode: false, mode: "payment", currency: "usd", amount_total: 100, amount_subtotal: 100,
  client_reference_id: ownerHash, metadata: { trialPurpose: "bundleen-sandbox-trial-v1", trialOwner: ownerHash, trialRequest: requestId, trialIssuedAt: String(signedAttempt?.requestedAt) }, status: "open", payment_status: "unpaid", url: "https://checkout.stripe.com/c/pay/cs_test_example#fixture", client_secret: "must-not-return", customer_details: { email: "private@example.test" }, payment_intent: "pi_private" }; }
beforeEach(async () => {
  vi.resetAllMocks(); vi.stubEnv("STRIPE_TEST_CHECKOUT_TRIAL", "1"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  m.user.mockResolvedValue({ id: "verified-user", isVerified: true }); signedAttempt = await prepareSandboxTrial("verified-user"); requestId = signedAttempt.requestId; m.create.mockImplementation(async () => session()); m.retrieve.mockImplementation(async () => session());
});
afterEach(() => vi.unstubAllEnvs());
it("creates only fixed simulated USD100-cent card Checkout with canonical return URLs and opaque ownership", async () => {
  const result = await createSandboxTrial("verified-user", { ...signedAttempt });
  expect(result).toEqual({ sessionId: "cs_test_example", status: "open", checkoutUrl: session().url });
  const [params, options] = m.create.mock.calls[0];
  expect(params.mode).toBe("payment"); expect(params.allowed_payment_method_types).toEqual(["card"]);
  expect(params.adaptive_pricing).toEqual({ enabled: false });
  expect(params.line_items).toMatchObject([{ quantity: 1, price_data: { currency: "usd", unit_amount: 100 } }]);
  expect(params.success_url).toBe("https://bundleen.com/app/payment-test?session_id={CHECKOUT_SESSION_ID}");
  expect(params.cancel_url).toBe("https://bundleen.com/app/payment-test?cancelled=1");
  expect(params.client_reference_id).toBe(ownerHash); expect(params.metadata.trialOwner).toBe(ownerHash);
  expect(params.payment_intent_data).toEqual({ metadata: params.metadata });
  expect(params).not.toHaveProperty("customer"); expect(params).not.toHaveProperty("setup_future_usage");
  expect(params.payment_intent_data).not.toHaveProperty("transfer_data");
  expect(options.idempotencyKey).toMatch(/^bundleen-sandbox-trial:[a-f0-9]{64}$/);
  expect(JSON.stringify(result)).not.toMatch(/must-not-return|private@example|pi_private/);
});
it("reuses identical request parameters and key after an uncertain network response", async () => {
  m.create.mockRejectedValueOnce(new Error("timeout")); const request = { ...signedAttempt };
  await expect(createSandboxTrial("verified-user", request)).rejects.toThrow("timeout");
  await createSandboxTrial("verified-user", request);
  expect(m.create.mock.calls[1]).toEqual(m.create.mock.calls[0]);
});
it("binds idempotency to current user as well as request UUID", async () => {
  await createSandboxTrial("verified-user", { ...signedAttempt }); const first = m.create.mock.calls[0][1];
  m.user.mockResolvedValue({ id: "other-user", isVerified: true });
  const otherHash = createHash("sha256").update("sandbox-trial-owner:other-user").digest("hex");
  m.create.mockResolvedValue({ ...session(), client_reference_id: otherHash, metadata: { ...session().metadata, trialOwner: otherHash } });
  await expect(createSandboxTrial("other-user", { ...signedAttempt })).rejects.toMatchObject({ status: 409 });
  const otherAttempt = await prepareSandboxTrial("other-user");
  m.create.mockResolvedValue({ ...session(), client_reference_id: otherHash, metadata: { ...session().metadata, trialOwner: otherHash, trialRequest: otherAttempt.requestId, trialIssuedAt: String(otherAttempt.requestedAt) } });
  await createSandboxTrial("other-user", otherAttempt);
  expect(m.create.mock.calls[1][1]).not.toEqual(first);
});
it.each(["sk_live_fixture", "rk_live_fixture", "", "not-a-key"])("rejects unsafe key %s without remote calls", async key => {
  vi.stubEnv("STRIPE_SECRET_KEY", key); expect(sandboxTrialEnabled()).toBe(false);
  await expect(createSandboxTrial("verified-user", { ...signedAttempt })).rejects.toMatchObject({ status: 503 });
  expect(m.construct).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled();
});
it("requires dedicated gate independently of service-payment flags", async () => {
  vi.stubEnv("STRIPE_TEST_CHECKOUT_TRIAL", "0"); vi.stubEnv("STRIPE_TEST_PAYMENTS", "1");
  await expect(getSandboxTrial("verified-user", "cs_test_example")).rejects.toMatchObject({ status: 503 }); expect(m.retrieve).not.toHaveBeenCalled();
});
it("allows a test restricted key without ever accepting a live key", async () => { vi.stubEnv("STRIPE_SECRET_KEY", "rk_test_fixture"); signedAttempt = await prepareSandboxTrial("verified-user"); requestId = signedAttempt.requestId; await createSandboxTrial("verified-user", { ...signedAttempt }); expect(m.create).toHaveBeenCalledOnce(); });
it.each([null, { id: "verified-user", isVerified: false }, { id: "foreign", isVerified: true }])("requires the current verified database user %#", async user => {
  m.user.mockResolvedValue(user); await expect(createSandboxTrial("verified-user", { ...signedAttempt })).rejects.toMatchObject({ status: 403 }); expect(m.create).not.toHaveBeenCalled();
});
it("rechecks verification after remote create before releasing its hosted URL", async () => {
  m.user.mockResolvedValueOnce({ id: "verified-user", isVerified: true }).mockResolvedValueOnce({ id: "verified-user", isVerified: false });
  await expect(createSandboxTrial("verified-user", { ...signedAttempt })).rejects.toMatchObject({ status: 403 });
});
it.each([-24 * 3600000, 120000])("rejects request outside safe idempotency retry window %s", async delta => {
  await expect(createSandboxTrial("verified-user", { ...signedAttempt, requestedAt: Date.now() + delta })).rejects.toMatchObject({ status: 409 }); expect(m.create).not.toHaveBeenCalled();
});
it.each([
  { livemode: true }, { id: "cs_live_foreign" }, { amount_total: 101 }, { amount_subtotal: 0 }, { currency: "eur" }, { mode: "subscription" },
  { client_reference_id: "foreign" }, { metadata: { ...session().metadata, trialOwner: "foreign" } }, { metadata: { ...session().metadata, trialPurpose: "service-payment" } },
])("rejects remote amount, mode, or ownership mismatch %j", async delta => {
  m.retrieve.mockResolvedValue({ ...session(), ...delta }); await expect(getSandboxTrial("verified-user", "cs_test_example")).rejects.toMatchObject({ status: 404 });
});
it("does not trust a completed URL or unpaid Checkout as proof of payment", async () => {
  m.retrieve.mockResolvedValue({ ...session(), status: "complete", payment_status: "unpaid" });
  expect(await getSandboxTrial("verified-user", "cs_test_example")).toEqual({ status: "pending", amountCents: 100, currency: "usd" });
});
it("returns only an owned remotely verified successful payment's narrow summary", async () => {
  m.retrieve.mockResolvedValue({ ...session(), status: "complete", payment_status: "paid" });
  expect(await getSandboxTrial("verified-user", "cs_test_example")).toEqual({ status: "paid", amountCents: 100, currency: "usd" });
});
it("rejects a different test session returned for the requested ID", async () => { m.retrieve.mockResolvedValue({ ...session(), id: "cs_test_other" }); await expect(getSandboxTrial("verified-user", "cs_test_example")).rejects.toMatchObject({ status: 404 }); });
it.each(["https://attacker.invalid/c/pay/test", "https://checkout.stripe.com.attacker.invalid/c/pay/test", "http://checkout.stripe.com/c/pay/test", "https://user@checkout.stripe.com/c/pay/test"])("rejects untrusted Checkout URL %s", async url => {
  m.create.mockResolvedValue({ ...session(), url }); await expect(createSandboxTrial("verified-user", { ...signedAttempt })).rejects.toMatchObject({ status: 503 });
});
it.each(["/pay/", "/c/pay/", "/g/pay/"])("accepts the exact owned test session on Stripe's hosted route %s", async prefix => {
  const url = `https://checkout.stripe.com${prefix}cs_test_example#fixture`;
  m.create.mockResolvedValue({ ...session(), url });
  expect((await createSandboxTrial("verified-user", signedAttempt)).checkoutUrl).toBe(url);
});
it.each(["/g/pay/cs_test_other", "/g/pay/cs_live_example", "/g/pay/cs_test_example/extra", "/other/cs_test_example"])("rejects a hosted URL that does not identify this Checkout session %s", async pathname => {
  m.create.mockResolvedValue({ ...session(), url: `https://checkout.stripe.com${pathname}` });
  await expect(createSandboxTrial("verified-user", signedAttempt)).rejects.toMatchObject({ status: 503 });
});

it("rejects edited token timestamps and signatures before creating Checkout", async () => {
  await expect(createSandboxTrial("verified-user", { ...signedAttempt, requestedAt: signedAttempt.requestedAt + 1 })).rejects.toMatchObject({ status: 409 });
  await expect(createSandboxTrial("verified-user", { ...signedAttempt, signature: "0".repeat(64) })).rejects.toMatchObject({ status: 409 });
  expect(m.create).not.toHaveBeenCalled();
});
it("rejects a different valid request UUID in create response", async () => {
  m.create.mockResolvedValue({ ...session(), metadata: { ...session().metadata, trialRequest: "22222222-2222-4222-8222-222222222222" } });
  await expect(createSandboxTrial("verified-user", signedAttempt)).rejects.toMatchObject({ status: 404 });
});
it("rejects a correctly signed old attempt after23h rather than renewing a Stripe idempotency key", async () => {
  vi.useFakeTimers();
  try { vi.setSystemTime(new Date(signedAttempt.requestedAt + 24 * 3600000));
    await expect(createSandboxTrial("verified-user", signedAttempt)).rejects.toMatchObject({ status: 409 }); expect(m.create).not.toHaveBeenCalled();
  } finally { vi.useRealTimers(); }
});
