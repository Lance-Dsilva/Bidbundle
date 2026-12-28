import "server-only";
import type { StripeMode } from "@/lib/server/stripe-mode";

/** Explicit mode is required: live reads must never fall back to sandbox. */
export function stripeCustomerIdentity(row: {
  stripeTestCustomerId: string | null;
  stripeLiveCustomerId: string | null;
}, mode: StripeMode): string | null {
  return mode === "live" ? row.stripeLiveCustomerId : row.stripeTestCustomerId;
}

export function stripeProviderIdentity(row: {
  stripeTestAccountId: string | null;
  stripeTestPayoutStatus: string;
  stripeLiveAccountId: string | null;
  stripeLivePayoutStatus: string;
}, mode: StripeMode): { accountId: string | null; payoutStatus: string } {
  return mode === "live"
    ? { accountId: row.stripeLiveAccountId, payoutStatus: row.stripeLivePayoutStatus }
    : { accountId: row.stripeTestAccountId, payoutStatus: row.stripeTestPayoutStatus };
}
