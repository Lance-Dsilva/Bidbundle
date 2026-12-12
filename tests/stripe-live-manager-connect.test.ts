import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ profile: vi.fn(), user: vi.fn(), update: vi.fn(), create: vi.fn(), retrieve: vi.fn(), link: vi.fn(), legacyCreate: vi.fn(), legacyLink: vi.fn(), construct: vi.fn() }));
vi.mock("stripe", () => ({ default: class {
  constructor(...args: unknown[]) { m.construct(...args); }
  accounts = { create: m.legacyCreate, retrieve: m.retrieve };
  accountLinks = { create: m.legacyLink };
  v2 = { core: { accounts: { create: m.create }, accountLinks: { create: m.link } } };
} }));
vi.mock("@/lib/server/db", () => ({ db: { providerProfile: { findUnique: m.profile, updateMany: m.update }, user: { findUnique: m.user } } }));
import { startStripeTestOnboarding, refreshStripeTestPayouts, stripeLivePayoutStatus, requireStripeTestAwardPayouts } from "@/lib/server/stripe-test-connect";
beforeEach(() => {
 for (const [key,value] of Object.entries({STRIPE_MODE:"live",NEXT_PUBLIC_STRIPE_MODE:"live",STRIPE_PAYMENTS_ENABLED:"1",STRIPE_SECRET_KEY:"sk_live_fixture",NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:"pk_live_fixture",STRIPE_WEBHOOK_SECRET:"whsec_platform",STRIPE_CONNECT_WEBHOOK_SECRET:"whsec_connect",APP_URL:"https://preview.example.invalid"}))vi.stubEnv(key,value);
  vi.resetAllMocks(); vi.stubEnv("STRIPE_TEST_CONNECT", "0"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture"); vi.stubEnv("STRIPE_TEST_APP_URL", "https://preview.example.invalid");
  m.profile.mockResolvedValue({ accountStatus: "active", stripeTestAccountId: "acct_never_use", stripeLiveAccountId: "acct_fixture" });
  m.user.mockResolvedValue({ email: "provider@example.test", role: "provider", isVerified: true });
  m.retrieve.mockImplementation(async (id: string) => ({ id, metadata: { bundleenProviderUserId: "provider" } }));
  m.create.mockResolvedValue({ object: "v2.core.account", id: "acct_created", livemode: true, metadata: { bundleenProviderUserId: "provider" } });
  m.link.mockResolvedValue({ object: "v2.core.account_link", account: "acct_fixture", livemode: true, url: "https://connect.stripe.com/setup/fixture" }); m.update.mockResolvedValue({ count: 1 });
});
afterEach(() => vi.unstubAllEnvs());
describe("live Connect", () => {
  it("uses only configured return URL and the authenticated provider account", async () => {
    expect(await startStripeTestOnboarding("provider")).toEqual({ url: "https://connect.stripe.com/setup/fixture" });
    expect(m.link).toHaveBeenCalledWith({ account: "acct_fixture", use_case: { type: "account_onboarding", account_onboarding: { return_url: "https://preview.example.invalid/app/provider/profile", refresh_url: "https://preview.example.invalid/app/provider/profile" } } });
    expect(m.create).not.toHaveBeenCalled(); expect(m.legacyCreate).not.toHaveBeenCalled(); expect(m.legacyLink).not.toHaveBeenCalled();
  });


it("disabled live mode blocks before Stripe calls",async()=>{vi.stubEnv("STRIPE_PAYMENTS_ENABLED","0");await expect(startStripeTestOnboarding("provider")).rejects.toMatchObject({status:503});expect(m.link).not.toHaveBeenCalled();});
});
