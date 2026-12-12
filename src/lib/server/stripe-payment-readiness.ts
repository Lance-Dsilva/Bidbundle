import "server-only";
import { stripeMode } from "@/lib/server/stripe-mode";
import { HoaWorkflowError } from "@/lib/server/hoa";

export function stripePaymentsReady(): boolean {
  if (stripeMode() !== "live") return true; // Existing sandbox feature gates still apply.
  return process.env.STRIPE_PAYMENTS_ENABLED === "1" &&
    process.env.NEXT_PUBLIC_STRIPE_MODE === "live" &&
    /^(sk|rk)_live_[A-Za-z0-9]+$/.test(process.env.STRIPE_SECRET_KEY ?? "") &&
    /^pk_live_[A-Za-z0-9]+$/.test(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "") &&
    /^whsec_[A-Za-z0-9]+$/.test(process.env.STRIPE_WEBHOOK_SECRET ?? "") &&
    /^whsec_[A-Za-z0-9]+$/.test(process.env.STRIPE_CONNECT_WEBHOOK_SECRET ?? "");
}
export function assertStripePaymentsReady(): void {
  if (!stripePaymentsReady()) throw new HoaWorkflowError("Payments are being set up. Please try again later.", 503);
}
