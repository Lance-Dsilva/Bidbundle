import { afterEach, describe, expect, it, vi } from "vitest";
import { stripeCustomerIdentity, stripeProviderIdentity } from "@/lib/server/stripe-identity";
import { requireSandboxStripeStorage } from "@/lib/server/stripe-storage-guard";
import * as card from "@/lib/server/stripe-test-card";
import * as connect from "@/lib/server/stripe-test-connect";
import * as payments from "@/lib/server/stripe-test-payments";
import * as transfers from "@/lib/server/stripe-test-transfers";
import * as refunds from "@/lib/server/stripe-test-refunds";
import * as recovery from "@/lib/server/stripe-test-payment-recovery";
import * as reconciliation from "@/lib/server/stripe-test-reconciliation";
import * as financial from "@/lib/server/stripe-financial-events";
import * as enrollment from "@/lib/server/enrollment-billing";
import * as authorization from "@/lib/server/enrollment-authorization";
import * as consent from "@/lib/server/visit-billing-consent";
import * as history from "@/lib/server/stripe-test-payment-history";
import { receiveStripeTestWebhook } from "@/lib/server/stripe-webhook-inbox";

vi.mock("@/lib/server/db", () => ({ db: new Proxy({}, { get() { throw new Error("Database access before live-storage guard"); } }) }));
vi.mock("stripe", () => ({ default: class { constructor() { throw new Error("Stripe access before live-storage guard"); } } }));
afterEach(() => vi.unstubAllEnvs());

it("selects live identities without falling back to existing sandbox identities", () => {
  const customer = { stripeTestCustomerId:"cus_sandbox", stripeLiveCustomerId:null };
  const provider = { stripeTestAccountId:"acct_sandbox", stripeTestPayoutStatus:"active", stripeLiveAccountId:null, stripeLivePayoutStatus:"not_connected" };
  expect(stripeCustomerIdentity(customer,"test")).toBe("cus_sandbox");
  expect(stripeCustomerIdentity(customer,"live")).toBeNull();
  expect(stripeProviderIdentity(provider,"live")).toEqual({accountId:null,payoutStatus:"not_connected"});
  expect(stripeProviderIdentity({...provider,stripeLiveAccountId:"acct_live_fixture",stripeLivePayoutStatus:"pending"},"test")).toEqual({accountId:"acct_sandbox",payoutStatus:"active"});
});
it("leaves test mode operations enabled", () => {
  vi.stubEnv("STRIPE_MODE","test");
  expect(() => requireSandboxStripeStorage()).not.toThrow();
});

const blocked = [
  [card, ["startStripeTestCardSetup","verifyStripeTestCardSetup"]],
  [connect,["startStripeTestOnboarding","refreshStripeTestPayouts","requireStripeTestAwardPayouts"]],
  [payments,["prepareStripeTestPayment","chargeStripeTestVisit"]],
  [transfers,["transferStripeTestPayment"]],
  [refunds,["requestStripeTestRefund","reserveStripeTestRefund","retryStripeTestRefund","processStripeTestRefund","reconcileStripeTestRefunds","recordStripeTestRefundSnapshot","recordStripeTestReversalSnapshot"]],
  [recovery,["getStripeTestPaymentRecovery","startStripeTestPaymentRecovery","retryStripeTestPayment"]],
  [reconciliation,["reconcileStripeTestPayments"]],
  [financial,["reconcileStripeFinancialEvent"]],
  [enrollment,["getEnrollmentBillingOffer","startEnrollmentBilling","confirmEnrollmentBilling"]],
  [authorization,["readEnrollmentAuthorization"]],
  [consent,["getVisitBillingOffer","acceptVisitBillingOffer","saveVerifiedStripeTestCard"]],
  [history,Object.keys(history)],
] as const;
describe("live mode cannot consume sandbox storage", () => {
  for (const [module,names] of blocked) for (const name of names) {
    it(`blocks ${name} before database or Stripe access`, async () => {
      vi.stubEnv("STRIPE_MODE","live");
      const operation = (module as Record<string,unknown>)[name] as (...args: unknown[]) => Promise<unknown>;
      await expect(operation()).rejects.toMatchObject({status:503});
    });
  }
  it("rejects live webhook intake without storing event references", async () => {
    vi.stubEnv("STRIPE_MODE","live");
    vi.stubEnv("STRIPE_TEST_WEBHOOK_INTAKE","1");
    const response = await receiveStripeTestWebhook(new Request("https://example.invalid/webhook",{method:"POST",body:"{}"}),"platform");
    expect(response.status).toBe(503);
  });
});
