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

/** Payment amount columns are PostgreSQL integers. */
const MAX_STORED_CENTS = 2_147_483_647;

function share(amountCents: number, bps: number) {
  return Number((BigInt(amountCents) * BigInt(bps)) / BigInt(10_000));
}

/** One completed visit charged on its own. */
export function visitChargeAmounts(providerCents: number, config: FeeConfig, hoaBps: number) {
  checkHoaBps(hoaBps);
  const platformFeeCents = bundleenFeeCents(providerCents, config);
  const amountCents = providerCents + platformFeeCents;
  if (amountCents > MAX_STORED_CENTS) throw new RangeError("Charge total is too large to store");
  const hoaShareCents = share(amountCents, hoaBps);
  if (hoaShareCents > platformFeeCents) throw new RangeError("HOA share exceeds the Bundleen fee");
  return { amountCents, platformFeeCents, providerAmountCents: providerCents, hoaShareCents };
}

/**
 * Several visits in one recurring charge. The fee (and its $2.00 minimum) is
 * worked out once on the charge's provider total, then spread across the visit
 * lines so every line still satisfies providerCents = grossCents - feeCents.
 */
export function recurringChargeLines(lineProviderCents: number[], config: FeeConfig, hoaBps: number) {
  checkHoaBps(hoaBps);
  // The database also requires hoaBps <= feeBps on recurring charges.
  if (hoaBps > config.feeBps) throw new RangeError("HOA share exceeds the Bundleen fee rate");
  const providerTotal = lineProviderCents.reduce((sum, cents) => sum + cents, 0);
  if (!Number.isSafeInteger(providerTotal)) throw new RangeError("Charge total is too large to represent exactly in cents");
  const fees = allocateFeeAcrossLines(lineProviderCents, bundleenFeeCents(providerTotal, config));
  if (providerTotal + fees.reduce((sum, cents) => sum + cents, 0) > MAX_STORED_CENTS) throw new RangeError("Charge total is too large to store");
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
 * Reads back the fee settings a consent was accepted under, from a stored
 * terms version such as "completed-visit-charge-v2;bundleen-fee-on-top:1000bps:min200".
 * Charges use these saved settings, so a later fee change never alters an
 * accepted price. Returns null for older terms that carried no fee rule.
 */
export function feeConfigFromTerms(termsVersion: string, prefix: string): FeeConfig | null {
  const match = termsVersion.startsWith(`${prefix};`) ? /;bundleen-fee-on-top:(\d{1,5})bps:min(\d{1,7})$/.exec(termsVersion) : null;
  if (!match) return null;
  const feeBps = Number(match[1]), feeMinCents = Number(match[2]);
  return feeBps <= 10_000 ? { feeBps, feeMinCents } : null;
}

/**
 * Resident total, fee included, when a provider maximum is split into exactly
 * `charges` charges the way the charge paths split it (earliest charges take
 * the extra cents), each with its own fee. Charging only some of those pieces
 * costs no more than this. Note that a *different* number of pieces can cost
 * more, because of rounding and the minimum fee, so callers that do not know
 * the count must take the maximum over every possible count.
 */
export function maximumWithPerChargeFees(maximumCents: number, charges: number, config: FeeConfig) {
  if (!Number.isInteger(charges) || charges <= 0) return priceCharge(maximumCents, config).totalCents;
  let total = 0;
  for (let sequence = 1; sequence <= charges; sequence++) {
    const visitCap = Math.floor(maximumCents / charges) + (sequence <= maximumCents % charges ? 1 : 0);
    total += priceCharge(visitCap, config).totalCents;
  }
  return total;
}

/**
 * Most a recurring resident can pay in one month, fee included. Monthly
 * billing is one charge of at most the cap. Per-visit billing splits the cap
 * across that month's n scheduled visits, where n is between 1 and
 * ceil(31 / cadenceDays), and charges each completed visit separately, so the
 * bound is the largest total over every possible n.
 */
export function recurringMonthlyMaximumWithFee(
  plan: { monthlyPriceCents: number; billingMode: string; cadenceDays: number },
  config: FeeConfig,
) {
  if (plan.billingMode === "monthly") return priceCharge(plan.monthlyPriceCents, config).totalCents;
  if (!Number.isInteger(plan.cadenceDays) || plan.cadenceDays < 1) throw new RangeError("Invalid recurring cadence");
  let most = 0;
  for (let visits = 1; visits <= Math.ceil(31 / plan.cadenceDays); visits++) {
    most = Math.max(most, maximumWithPerChargeFees(plan.monthlyPriceCents, visits, config));
  }
  return most;
}
