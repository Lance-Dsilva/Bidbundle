import "server-only";
import { stripeMode } from "@/lib/server/stripe-mode";
import { stripePaymentsReady } from "@/lib/server/stripe-payment-readiness";

/**
 * One gate for recurring money movement (#56). Test mode keeps its three
 * sandbox switches. Live mode adds no switch of its own: it needs
 * RECURRING_PLANS plus the shared live readiness gate, and that gate (like
 * scripts/verify-stripe-mode.mjs) still refuses RECURRING_PLANS in live mode.
 * So recurring charges stay off in live until both guards are changed on purpose.
 */
export function recurringMoneyEnabled(): boolean {
  if (process.env.RECURRING_PLANS !== "1") return false;
  if (stripeMode() === "live") return stripePaymentsReady();
  return process.env.RECURRING_TEST_PAYMENTS === "1" && process.env.STRIPE_TEST_PAYMENTS === "1";
}

/** Saving a card needs plans and payments, but not the recurring charge switch. */
export function recurringCardsEnabled(): boolean {
  if (process.env.RECURRING_PLANS !== "1") return false;
  return stripeMode() === "live" ? stripePaymentsReady() : process.env.STRIPE_TEST_PAYMENTS === "1";
}
