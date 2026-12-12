import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startStripeTestCardSetup, verifyStripeTestCardSetup } from "@/lib/server/stripe-test-card";

const mocks = vi.hoisted(() => ({
  save: vi.fn(), offer: vi.fn(), customer: vi.fn(), update: vi.fn(), createCustomer: vi.fn(), createIntent: vi.fn(), retrieveIntent: vi.fn(),
}));
vi.mock("stripe", () => ({
  default: class {
    customers = { create: mocks.createCustomer };
    setupIntents = { create: mocks.createIntent, retrieve: mocks.retrieveIntent };
  },
}));
vi.mock("@/lib/server/visit-billing-consent", () => ({ getVisitBillingOffer: mocks.offer, saveVerifiedStripeTestCard: mocks.save }));
vi.mock("@/lib/server/db", () => ({
  db: { user: { findUniqueOrThrow: mocks.customer, updateMany: mocks.update } },
}));

describe("Stripe live card setup", () => {
  const accepted = { stripeMode: "live", termsToken: "accepted_terms", acceptedAt: "2026-11-15T21:00:00.000Z" };
  beforeEach(() => {
 for (const [key,value] of Object.entries({STRIPE_MODE:"live",NEXT_PUBLIC_STRIPE_MODE:"live",STRIPE_PAYMENTS_ENABLED:"1",STRIPE_SECRET_KEY:"sk_live_fixture",NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:"pk_live_fixture",STRIPE_WEBHOOK_SECRET:"whsec_platform",STRIPE_CONNECT_WEBHOOK_SECRET:"whsec_connect",STRIPE_APP_URL:"https://preview.example.invalid"}))vi.stubEnv(key,value);
    vi.resetAllMocks();
    vi.stubEnv("STRIPE_TEST_CARD_SETUP", "0");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
    mocks.offer.mockResolvedValue(accepted);
    mocks.customer.mockResolvedValue({ stripeTestCustomerId: "cus_never_use", stripeLiveCustomerId: "cus_fixture" });
    mocks.createIntent.mockResolvedValue({ livemode: true, customer: "cus_fixture", client_secret: "fixture_secret" });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("creates a card-only SetupIntent bound to the payer and accepted agreement with a retry key", async () => {
    await expect(startStripeTestCardSetup("payer", "agreement", "attempt")).resolves.toEqual({ clientSecret: "fixture_secret" });
    await startStripeTestCardSetup("payer", "agreement", "attempt");
    expect(mocks.offer).toHaveBeenCalledWith("payer", "agreement");
    expect(mocks.createIntent).toHaveBeenCalledWith({
      customer: "cus_fixture", allowed_payment_method_types: ["card"], usage: "off_session",
      metadata: { bundleenAgreementId: "agreement", bundleenTermsToken: "accepted_terms", bundleenConsentAt: accepted.acceptedAt },
    }, { idempotencyKey: expect.any(String) });
    expect(mocks.createIntent.mock.calls[0][1]).toEqual(mocks.createIntent.mock.calls[1][1]);
  });



it("disabled live mode blocks before Stripe calls",async()=>{vi.stubEnv("STRIPE_PAYMENTS_ENABLED","0");await expect(startStripeTestCardSetup("payer","agreement","attempt")).rejects.toMatchObject({status:503});expect(mocks.createIntent).not.toHaveBeenCalled();});
});
