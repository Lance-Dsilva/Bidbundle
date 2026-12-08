/**
 * Payment-row amounts for the fee-on-top model (#137, part 2).
 *
 * Stored payment rows keep their existing shape and database rules:
 *   amountCents         = what the resident pays (provider price + Bundleen fee)
 *   providerAmountCents = the provider's price, paid in full
 *   platformFeeCents    = the Bundleen fee
 *   hoaShareCents       = floor(amountCents * hoaBps / 10000), funded from the fee
 * Sales tax is not part of these rows yet: no wave 1 service is taxed.
 */
import { allocateFeeAcrossLines, bundleenFeeCents, priceCharge, type FeeConfig } from "@/lib/resident-price";

/** Owner decision: the HOA share is capped at 2% and funded from Bundleen's fee. */
export const MAX_HOA_SHARE_BPS = 200;

function checkHoaBps(hoaBps: number) {
  if (!Number.isInteger(hoaBps) || hoaBps < 0 || hoaBps > MAX_HOA_SHARE_BPS) {
    throw new RangeError("HOA share must be between 0 and 200 basis points");
  }
}

function share(amountCents: number, bps: number) {
  return Number((BigInt(amountCents) * BigInt(bps)) / BigInt(10_000));
}

/** One completed visit charged on its own. */
export function visitChargeAmounts(providerCents: number, config: FeeConfig, hoaBps: number) {
  checkHoaBps(hoaBps);
  const platformFeeCents = bundleenFeeCents(providerCents, config);
  const amountCents = providerCents + platformFeeCents;
  if (!Number.isSafeInteger(amountCents)) throw new RangeError("Charge total is too large to represent exactly in cents");
  const hoaShareCents = share(amountCents, hoaBps);
  return { amountCents, platformFeeCents, providerAmountCents: providerCents, hoaShareCents };
}

/**
 * Several visits in one recurring charge. The fee (and its $2.00 minimum) is
 * worked out once on the charge's provider total, then spread across the visit
 * lines so every line still satisfies providerCents = grossCents - feeCents.
 */
export function recurringChargeLines(lineProviderCents: number[], config: FeeConfig, hoaBps: number) {
  checkHoaBps(hoaBps);
  const providerTotal = lineProviderCents.reduce((sum, cents) => sum + cents, 0);
  if (!Number.isSafeInteger(providerTotal)) throw new RangeError("Charge total is too large to represent exactly in cents");
  const fees = allocateFeeAcrossLines(lineProviderCents, bundleenFeeCents(providerTotal, config));
  return lineProviderCents.map((providerCents, index) => {
    const feeCents = fees[index];
    const grossCents = providerCents + feeCents;
    // The database requires hoaCents = floor(gross * hoaBps / 10000) on every
    // line. At 2% or less that always fits inside the line's fee share.
    const hoaCents = share(grossCents, hoaBps);
    if (hoaCents > feeCents) throw new RangeError("HOA share exceeds this line's fee");
    return { grossCents, feeCents, providerCents, hoaCents };
  });
}

/**
 * Text bound into every consent's terms, so accepting a price also accepts the
 * fee rule in force. Changing either setting changes the terms the resident
 * must accept again.
 */
export function feeTermsFingerprint({ feeBps, feeMinCents }: FeeConfig) {
  return `bundleen-fee-on-top:${feeBps}bps:min${feeMinCents}`;
}

/**
 * Most a capped-enrollment resident can pay, fee included: the provider
 * maximum split across visits exactly as the charge path splits it (earliest
 * visits take the extra cents), with each visit's own fee added.
 */
export function enrollmentMaximumWithFee(maximumCents: number, visits: number, config: FeeConfig) {
  if (!Number.isInteger(visits) || visits <= 0) return priceCharge(maximumCents, config).totalCents;
  let total = 0;
  for (let sequence = 1; sequence <= visits; sequence++) {
    const visitCap = Math.floor(maximumCents / visits) + (sequence <= maximumCents % visits ? 1 : 0);
    total += priceCharge(visitCap, config).totalCents;
  }
  return total;
}
