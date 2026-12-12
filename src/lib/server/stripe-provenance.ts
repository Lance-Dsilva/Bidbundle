import "server-only";
import { stripeMode } from "@/lib/server/stripe-mode";
import { HoaWorkflowError } from "@/lib/server/hoa";

export function requireStripeRecordMode(row: { stripeMode?: string } | null | undefined): void {
  // Missing mode is tolerated only by legacy test fixtures, never by live mode.
  if (!row || (row.stripeMode ?? "test") !== stripeMode()) {
    throw new HoaWorkflowError("This service belongs to a different payment environment. Open a service in the current environment.", 409);
  }
}
export function customerField() { return stripeMode() === "live" ? "stripeLiveCustomerId" : "stripeTestCustomerId"; }
export function accountField() { return stripeMode() === "live" ? "stripeLiveAccountId" : "stripeTestAccountId"; }
export function payoutField() { return stripeMode() === "live" ? "stripeLivePayoutStatus" : "stripeTestPayoutStatus"; }
