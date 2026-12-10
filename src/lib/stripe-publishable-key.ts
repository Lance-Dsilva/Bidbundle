/**
 * Returns the publishable key only when it matches NEXT_PUBLIC_STRIPE_MODE
 * (default "test"), so a browser never loads Stripe.js in the wrong mode.
 */
export function stripePublishableKeyForMode(
  key: string | undefined,
  mode: string | undefined = process.env.NEXT_PUBLIC_STRIPE_MODE,
): string | null {
  const prefix = mode === "live" ? "pk_live_" : "pk_test_";
  return key?.startsWith(prefix) ? key : null;
}
