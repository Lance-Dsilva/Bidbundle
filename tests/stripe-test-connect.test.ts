import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ profile: vi.fn(), user: vi.fn(), update: vi.fn(), create: vi.fn(), retrieve: vi.fn(), link: vi.fn(), legacyCreate: vi.fn(), legacyLink: vi.fn(), construct: vi.fn() }));
vi.mock("stripe", () => ({ default: class {
  constructor(...args: unknown[]) { m.construct(...args); }
  accounts = { create: m.legacyCreate, retrieve: m.retrieve };
  accountLinks = { create: m.legacyLink };
  v2 = { core: { accounts: { create: m.create }, accountLinks: { create: m.link } } };
} }));
vi.mock("@/lib/server/db", () => ({ db: { providerProfile: { findUnique: m.profile, updateMany: m.update }, user: { findUnique: m.user } } }));
import { startStripeTestOnboarding, refreshStripeTestPayouts, stripeTestPayoutStatus, requireStripeTestAwardPayouts } from "@/lib/server/stripe-test-connect";
beforeEach(() => {
  vi.resetAllMocks(); vi.stubEnv("STRIPE_TEST_CONNECT", "1"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("STRIPE_TEST_APP_URL", "https://preview.example.invalid");
  m.profile.mockResolvedValue({ accountStatus: "active", stripeTestAccountId: "acct_fixture" });
  m.user.mockResolvedValue({ email: "provider@example.test", role: "provider", isVerified: true });
  m.retrieve.mockImplementation(async (id: string) => ({ id, metadata: { bundleenProviderUserId: "provider" } }));
  m.create.mockResolvedValue({ object: "v2.core.account", id: "acct_created", livemode: false, metadata: { bundleenProviderUserId: "provider" } });
  m.link.mockResolvedValue({ object: "v2.core.account_link", account: "acct_fixture", livemode: false, url: "https://connect.stripe.com/setup/fixture" }); m.update.mockResolvedValue({ count: 1 });
});
afterEach(() => vi.unstubAllEnvs());
describe("sandbox Connect", () => {
  it("uses only configured return URL and the authenticated provider account", async () => {
    expect(await startStripeTestOnboarding("provider")).toEqual({ url: "https://connect.stripe.com/setup/fixture" });
    expect(m.link).toHaveBeenCalledWith({ account: "acct_fixture", use_case: { type: "account_onboarding", account_onboarding: { return_url: "https://preview.example.invalid/app/provider/profile", refresh_url: "https://preview.example.invalid/app/provider/profile" } } });
    expect(m.create).not.toHaveBeenCalled(); expect(m.legacyCreate).not.toHaveBeenCalled(); expect(m.legacyLink).not.toHaveBeenCalled();
  });
  it("uses the winning account after concurrent setup", async () => {
    m.profile.mockResolvedValueOnce({ accountStatus: "active", stripeTestAccountId: null }); m.create.mockResolvedValue({ object: "v2.core.account", id: "acct_loser", livemode: false, metadata: { bundleenProviderUserId: "provider" } });
    await startStripeTestOnboarding("provider", "US");
    expect(m.link.mock.calls[0][0].account).toBe("acct_fixture");
    expect(m.create.mock.calls[0][0]).toEqual({ dashboard: "express", contact_email: "provider@example.test", identity: { country: "us" }, defaults: { responsibilities: { fees_collector: "application", losses_collector: "application" } }, configuration: { merchant: { capabilities: { card_payments: { requested: true } } }, recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } }, metadata: { bundleenProviderUserId: "provider" } });
    expect(m.create.mock.calls[0][1].idempotencyKey).toMatch(/^bundleen-test-connect-v2:/);
    expect(m.legacyCreate).not.toHaveBeenCalled();
  });
  it("rejects live keys before any Stripe operation", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
    await expect(startStripeTestOnboarding("provider")).rejects.toMatchObject({ status: 503 });
    expect(m.create).not.toHaveBeenCalled(); expect(m.link).not.toHaveBeenCalled();
  });
  it("withholds a link after suspension", async () => {
    m.profile.mockResolvedValueOnce({ accountStatus: "active", stripeTestAccountId: "acct_fixture" }).mockResolvedValueOnce({ accountStatus: "suspended", stripeTestAccountId: "acct_fixture" });
    await expect(startStripeTestOnboarding("provider")).rejects.toMatchObject({ status: 403 });
  });
  it("rejects unsafe return or destination URLs", async () => {
    vi.stubEnv("STRIPE_TEST_APP_URL", "http://public.example.invalid");
    await expect(startStripeTestOnboarding("provider")).rejects.toMatchObject({ status: 503 }); expect(m.link).not.toHaveBeenCalled();
    vi.stubEnv("STRIPE_TEST_APP_URL", "https://preview.example.invalid"); m.link.mockResolvedValue({ object: "v2.core.account_link", account: "acct_fixture", livemode: false, url: "https://attacker.example.invalid/setup" });
    await expect(startStripeTestOnboarding("provider")).rejects.toMatchObject({ status: 503 });
  });
  it("never treats return from onboarding as payout activation", async () => {
    m.retrieve.mockResolvedValue({ id: "acct_fixture", metadata: { bundleenProviderUserId: "provider" }, charges_enabled: false, payouts_enabled: false, capabilities: {} });
    expect(await refreshStripeTestPayouts("provider")).toEqual({ status: "pending" });
    expect(m.update.mock.calls[0][0].data).toEqual({ stripeTestPayoutStatus: "pending" });
  });
  it("rejects a Stripe account belonging to another provider", async () => {
    m.retrieve.mockResolvedValue({ id: "acct_fixture", metadata: { bundleenProviderUserId: "other" } });
    await expect(refreshStripeTestPayouts("provider")).rejects.toMatchObject({ status: 409 }); expect(m.update).not.toHaveBeenCalled();
  });
  it("marks active only when payouts, charges and transfers are enabled", () => {
    const account = { charges_enabled: true, payouts_enabled: true, capabilities: { transfers: "active" as const }, requirements: { disabled_reason: null, past_due: [] } };
    expect(stripeTestPayoutStatus(account)).toBe("active");
    expect(stripeTestPayoutStatus({ ...account, payouts_enabled: false })).toBe("pending");
    expect(stripeTestPayoutStatus({ ...account, requirements: { disabled_reason: "requirements.past_due", past_due: ["external_account"] } })).toBe("restricted");
  });
});

describe("Accounts v2 contract without changing payout authority", () => {
  it("takes the contact email only from the verified stored provider", async () => {
    m.profile.mockResolvedValueOnce({ accountStatus: "active", stripeTestAccountId: null });
    m.user.mockResolvedValue({ email: "  Provider@Example.TEST  ", role: "provider", isVerified: true });
    await startStripeTestOnboarding("provider", "US");
    expect(m.user).toHaveBeenCalledWith({ where: { id: "provider" }, select: { email: true, role: true, isVerified: true } });
    expect(m.create.mock.calls[0][0].contact_email).toBe("provider@example.test");
  });
  it.each([
    null,
    { email: "provider@example.test", role: "homeowner", isVerified: true },
    { email: "provider@example.test", role: "provider", isVerified: false },
    { email: "not-an-email", role: "provider", isVerified: true },
    { email: "", role: "provider", isVerified: true },
    { email: "a".repeat(255) + "@example.test", role: "provider", isVerified: true },
  ])("does not create an account without a valid verified provider contact %#", async provider => {
    m.profile.mockResolvedValue({ accountStatus: "active", stripeTestAccountId: null }); m.user.mockResolvedValue(provider);
    await expect(startStripeTestOnboarding("provider", "US")).rejects.toMatchObject({ status: 409 });
    expect(m.create).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled(); expect(m.link).not.toHaveBeenCalled();
  });
  it("resumes a stored account without replacing or requiring contact email", async () => {
    m.user.mockRejectedValue(new Error("Must not look up replacement identity"));
    await startStripeTestOnboarding("provider");
    expect(m.user).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled(); expect(m.link).toHaveBeenCalled();
  });
  it("persists a validated new account only as pending", async () => {
    m.profile.mockResolvedValueOnce({ accountStatus: "active", stripeTestAccountId: null }).mockResolvedValue({ accountStatus: "active", stripeTestAccountId: "acct_created" });
    m.link.mockResolvedValue({ object: "v2.core.account_link", account: "acct_created", livemode: false, url: "https://connect.stripe.com/setup/fixture" });
    await startStripeTestOnboarding("provider", "US");
    expect(m.update).toHaveBeenCalledWith({ where: { userId: "provider", accountStatus: "active", stripeTestAccountId: null }, data: { stripeTestAccountId: "acct_created", stripeTestPayoutStatus: "pending" } });
    expect(m.retrieve).toHaveBeenCalledWith("acct_created");
    // Uses the SDK's supported default version, never an untyped preview override.
    expect(m.construct.mock.calls[0][1]).toEqual({ timeout: 8000, maxNetworkRetries: 0 });
  });
  it.each([
    { id: "acct_created", livemode: true, object: "v2.core.account", metadata: { bundleenProviderUserId: "provider" } },
    { id: "acct_created", object: "v2.core.account", metadata: { bundleenProviderUserId: "provider" } },
    { id: "not_an_account", livemode: false, object: "v2.core.account", metadata: { bundleenProviderUserId: "provider" } },
    { id: "acct_created", livemode: false, object: "account", metadata: { bundleenProviderUserId: "provider" } },
    { id: "acct_created", livemode: false, object: "v2.core.account", metadata: { bundleenProviderUserId: "other" } },
    { id: "acct_created", livemode: false, object: "v2.core.account" },
  ])("does not attach an unverified create response %#", async account => {
    m.profile.mockResolvedValue({ accountStatus: "active", stripeTestAccountId: null }); m.create.mockResolvedValue(account);
    await expect(startStripeTestOnboarding("provider", "US")).rejects.toMatchObject({ status: 409 });
    expect(m.update).not.toHaveBeenCalled(); expect(m.link).not.toHaveBeenCalled();
  });
  it.each([
    { object: "v2.core.account_link", account: "acct_other", livemode: false },
    { object: "v2.core.account_link", account: "acct_fixture", livemode: true },
    { object: "v2.core.account_link", account: "acct_fixture" },
    { object: "account_link", account: "acct_fixture", livemode: false },
  ])("withholds a foreign, live or wrong-format onboarding link %#", async link => {
    m.link.mockResolvedValue({ ...link, url: "https://connect.stripe.com/setup/fixture" });
    await expect(startStripeTestOnboarding("provider")).rejects.toMatchObject({ status: 503 });
  });
  it("does not recreate an existing account when v2 onboarding is unavailable", async () => {
    m.link.mockRejectedValue(new Error("Account not yet available in API v2"));
    await expect(startStripeTestOnboarding("provider")).rejects.toThrow("Account not yet available");
    expect(m.create).not.toHaveBeenCalled(); expect(m.legacyCreate).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled();
  });
  it("uses stable create identity and never falls back to v1 after a v2 error", async () => {
    m.profile.mockResolvedValue({ accountStatus: "active", stripeTestAccountId: null }); m.create.mockRejectedValue(new Error("identity_country_required"));
    await expect(startStripeTestOnboarding("provider", "US")).rejects.toThrow("identity_country_required");
    await expect(startStripeTestOnboarding("provider", "US")).rejects.toThrow("identity_country_required");
    expect(m.create.mock.calls[0]).toEqual(m.create.mock.calls[1]);
    expect(m.create.mock.calls[0][0].identity).toEqual({ country: "us" });
    expect(m.legacyCreate).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled(); expect(m.link).not.toHaveBeenCalled();
  });
  it.each([undefined, "CA", "us", "", "US "])("requires an explicit supported country before new account creation (%s)", async country => {
    m.profile.mockResolvedValue({ accountStatus: "active", stripeTestAccountId: null });
    await expect(startStripeTestOnboarding("provider", country as "US" | undefined)).rejects.toMatchObject({ status: 400 });
    expect(m.create).not.toHaveBeenCalled(); expect(m.link).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled();
  });
  it("recipient transfers alone never satisfy the unchanged v1 award readiness check", async () => {
    m.retrieve.mockResolvedValue({ id: "acct_fixture", metadata: { bundleenProviderUserId: "provider" }, charges_enabled: false, payouts_enabled: false, capabilities: { transfers: "active" }, requirements: { past_due: [] } });
    await expect(requireStripeTestAwardPayouts("provider")).rejects.toMatchObject({ status: 409 });
    expect(m.retrieve).toHaveBeenCalledWith("acct_fixture"); expect(m.create).not.toHaveBeenCalled();
  });
  it.each([
    { id: "acct_foreign", metadata: { bundleenProviderUserId: "provider" } },
    { id: "acct_fixture", metadata: { bundleenProviderUserId: "other" } },
    { id: "acct_fixture", metadata: {} },
  ])("verifies the stored account remotely before creating any link %#", async account => {
    m.retrieve.mockResolvedValue(account);
    await expect(startStripeTestOnboarding("provider")).rejects.toMatchObject({ status: 409 });
    expect(m.link).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled();
  });
  it("does not create a link when the ownership lookup fails", async () => {
    m.retrieve.mockRejectedValue(new Error("Stripe unavailable"));
    await expect(startStripeTestOnboarding("provider")).rejects.toThrow("Stripe unavailable");
    expect(m.link).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled();
  });
  it("rechecks local ownership after the remote read and before creating a link", async () => {
    m.profile.mockResolvedValueOnce({ accountStatus: "active", stripeTestAccountId: "acct_fixture" }).mockResolvedValue({ accountStatus: "active", stripeTestAccountId: "acct_replaced" });
    await expect(startStripeTestOnboarding("provider")).rejects.toMatchObject({ status: 409 });
    expect(m.retrieve).toHaveBeenCalledWith("acct_fixture"); expect(m.link).not.toHaveBeenCalled();
  });
});

describe("authoritative sandbox award check", () => {
  const active = { id: "acct_fixture", metadata: { bundleenProviderUserId: "provider" }, charges_enabled: true, payouts_enabled: true, capabilities: { transfers: "active" }, requirements: { past_due: [] } };
  it("returns only the freshly retrieved owning account", async () => {
    m.retrieve.mockResolvedValue(active);
    await expect(requireStripeTestAwardPayouts("provider")).resolves.toBe("acct_fixture");
    expect(m.retrieve).toHaveBeenCalledWith("acct_fixture");
  });
  it.each([false, true])("rejects pending/restricted payouts (restricted=%s)", async (restricted) => {
    m.retrieve.mockResolvedValue({ ...active, payouts_enabled: false, requirements: { disabled_reason: restricted ? "requirements.past_due" : null } });
    await expect(requireStripeTestAwardPayouts("provider")).rejects.toMatchObject({ status: 409 });
  });
  it("rejects a missing account without attempting Stripe", async () => {
    m.profile.mockResolvedValue({ accountStatus: "active", stripeTestAccountId: null });
    await expect(requireStripeTestAwardPayouts("provider")).rejects.toMatchObject({ status: 409 });
    expect(m.retrieve).not.toHaveBeenCalled();
  });
  it("rejects suspension or account replacement during the Stripe read", async () => {
    m.retrieve.mockResolvedValue(active); m.update.mockResolvedValue({ count: 0 });
    await expect(requireStripeTestAwardPayouts("provider")).rejects.toMatchObject({ status: 409 });
  });
  it("fails closed on Stripe failure instead of trusting cached status", async () => {
    m.retrieve.mockRejectedValue(new Error("timeout"));
    await expect(requireStripeTestAwardPayouts("provider")).rejects.toThrow("timeout");
    expect(m.update).not.toHaveBeenCalled();
  });
});
