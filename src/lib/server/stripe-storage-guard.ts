import "server-only";
import { stripeMode } from "@/lib/server/stripe-mode";
import { HoaWorkflowError } from "@/lib/server/hoa";

export const LIVE_STRIPE_STORAGE_UNAVAILABLE = "Live payments are not available yet. Please try again later.";

/**
 * Identity columns alone do not make the existing sandbox ledgers safe for live
 * use. Keep every legacy money/card entry point closed in live mode until its
 * durable records, recovery, and webhook processing carry verified provenance.
 */
export function requireSandboxStripeStorage(): void {
  if (stripeMode() === "live") throw new HoaWorkflowError(LIVE_STRIPE_STORAGE_UNAVAILABLE, 503);
}
