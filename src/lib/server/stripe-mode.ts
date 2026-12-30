import "server-only";

/**
 * One switch for the Stripe mode of this deployment.
 * STRIPE_MODE=live accepts only live keys and live objects; anything else stays test.
 * HOA revenue share, referral credits and the $1 sandbox trial remain test-only by design.
 * Recurring plans follow the mode; see recurring-mode.ts.
 */
export type StripeMode = "test" | "live";

export function stripeMode(): StripeMode {
  return process.env.STRIPE_MODE === "live" ? "live" : "test";
}

/** The `livemode` value every Stripe object and event must carry in this deployment. */
export function stripeLivemode(): boolean {
  return stripeMode() === "live";
}

/** True only for a secret or restricted key that matches the configured mode. */
export function isStripeSecretKeyForMode(key: string | undefined | null): key is string {
  if (!key) return false;
  const pattern = stripeMode() === "live" ? /^(sk|rk)_live_[A-Za-z0-9]+$/ : /^(sk|rk)_test_[A-Za-z0-9]+$/;
  return pattern.test(key);
}
