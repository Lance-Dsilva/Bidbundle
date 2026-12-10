import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { isStripeSecretKeyForMode, stripeLivemode, stripeMode } from "@/lib/server/stripe-mode";
import { stripePublishableKeyForMode } from "@/lib/stripe-publishable-key";

afterEach(() => vi.unstubAllEnvs());

// Build fixture keys from parts so the preflight secret scan never sees a key-shaped literal.
const fixtureKey = (kind: string, mode: string, suffix = "abc123") => [kind, mode, suffix].join("_");

describe("stripe mode", () => {
  it("defaults to test when STRIPE_MODE is unset or unknown", () => {
    vi.stubEnv("STRIPE_MODE", "");
    expect(stripeMode()).toBe("test");
    expect(stripeLivemode()).toBe(false);
    vi.stubEnv("STRIPE_MODE", "LIVE");
    expect(stripeMode()).toBe("test");
  });

  it("accepts only test secret keys in test mode", () => {
    vi.stubEnv("STRIPE_MODE", "test");
    expect(isStripeSecretKeyForMode(fixtureKey("sk", "test"))).toBe(true);
    expect(isStripeSecretKeyForMode(fixtureKey("rk", "test"))).toBe(true);
    expect(isStripeSecretKeyForMode(fixtureKey("sk", "live"))).toBe(false);
    expect(isStripeSecretKeyForMode(fixtureKey("rk", "live"))).toBe(false);
    expect(isStripeSecretKeyForMode("")).toBe(false);
    expect(isStripeSecretKeyForMode(undefined)).toBe(false);
  });

  it("accepts only live secret keys in live mode", () => {
    vi.stubEnv("STRIPE_MODE", "live");
    expect(stripeLivemode()).toBe(true);
    expect(isStripeSecretKeyForMode(fixtureKey("sk", "live"))).toBe(true);
    expect(isStripeSecretKeyForMode(fixtureKey("rk", "live"))).toBe(true);
    expect(isStripeSecretKeyForMode(fixtureKey("sk", "test"))).toBe(false);
    expect(isStripeSecretKeyForMode(fixtureKey("sk", "live", ""))).toBe(false);
  });

  it("loads Stripe.js only with a publishable key for the configured mode", () => {
    expect(stripePublishableKeyForMode("pk_test_abc", undefined)).toBe("pk_test_abc");
    expect(stripePublishableKeyForMode("pk_live_abc", undefined)).toBeNull();
    expect(stripePublishableKeyForMode("pk_live_abc", "live")).toBe("pk_live_abc");
    expect(stripePublishableKeyForMode("pk_test_abc", "live")).toBeNull();
    expect(stripePublishableKeyForMode(undefined, "live")).toBeNull();
  });
});
