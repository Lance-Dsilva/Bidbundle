import "server-only";
import { stripeMode } from "@/lib/server/stripe-mode";
import { assertStripePaymentsReady } from "@/lib/server/stripe-payment-readiness";

export const LIVE_STRIPE_STORAGE_UNAVAILABLE = "Live payments are not available yet. Please try again later.";

/** Deployment readiness is separate from each record's immutable mode checks. */
export function requireSandboxStripeStorage(): void {
  if (stripeMode() === "live") assertStripePaymentsReady();
}
