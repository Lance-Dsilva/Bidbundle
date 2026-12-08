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
 * Most a resident can pay, fee included, when a provider maximum is charged in
 * `charges` separate charges: the maximum is split exactly as the charge paths
 * split it (earliest charges take the extra cents) and each charge adds its
 * own fee. Fewer charges never cost more, so this is a true upper bound.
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
