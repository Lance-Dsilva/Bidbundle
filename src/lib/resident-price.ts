/**
 * Resident pricing with Bundleen's fee added on top of the provider's price (#137).
 *
 * The provider is always paid exactly their rate-card amount. The resident pays
 * provider price + Bundleen fee + sales tax. All amounts are integer cents.
 * Card processing is absorbed by Bundleen and never appears here.
 *
 * Vocabulary: `feeCents` here is what payment rows store as `platformFeeCents`;
 * `providerCents` is what they store as `providerAmountCents`.
 */

const BASIS_POINTS_PER_WHOLE = BigInt(10_000);

export type FeeConfig = {
  /** Bundleen fee as basis points of the provider price (1000 = 10%). */
  feeBps: number;
  /** Smallest fee on any charge that has a provider price, in cents. */
  feeMinCents: number;
};

export type ChargeBreakdown = {
  providerCents: number;
  feeCents: number;
  taxCents: number;
  totalCents: number;
};

function wholeCents(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a nonnegative integer number of cents`);
  }
  return value;
}

function checkFeeConfig({ feeBps, feeMinCents }: FeeConfig): void {
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 10_000) {
    throw new RangeError("Fee must be between 0 and 10,000 basis points");
  }
  wholeCents(feeMinCents, "Fee minimum");
}

/**
 * max(provider price × fee rate, minimum), rounded to the nearest cent with
 * halves rounded up. A zero provider price carries no fee.
 */
export function bundleenFeeCents(providerCents: number, config: FeeConfig): number {
  wholeCents(providerCents, "Provider price");
  checkFeeConfig(config);
  if (providerCents === 0) return 0;
  const scaled = BigInt(providerCents) * BigInt(config.feeBps);
  const percentageCents = Number((scaled + BASIS_POINTS_PER_WHOLE / BigInt(2)) / BASIS_POINTS_PER_WHOLE);
  return Math.max(percentageCents, config.feeMinCents);
}

/** The one breakdown every quote, price list, charge and receipt should use. */
export function priceCharge(
  providerCents: number,
  config: FeeConfig,
  { taxCents = 0 }: { taxCents?: number } = {},
): ChargeBreakdown {
  wholeCents(taxCents, "Sales tax");
  const feeCents = bundleenFeeCents(providerCents, config);
  const totalCents = providerCents + feeCents + taxCents;
  if (!Number.isSafeInteger(totalCents)) {
    throw new RangeError("Charge total is too large to represent exactly in cents");
  }
  return { providerCents, feeCents, taxCents, totalCents };
}

/**
 * Splits one charge-level fee (for example a monthly minimum) across that
 * charge's lines in proportion to each line's provider price, so the line fees
 * always sum to exactly `feeCents`. Leftover cents go to the largest
 * remainders, earliest line first on ties.
 */
export function allocateFeeAcrossLines(lineProviderCents: number[], feeCents: number): number[] {
  wholeCents(feeCents, "Fee");
  if (lineProviderCents.length === 0) throw new RangeError("A charge needs at least one line");
  lineProviderCents.forEach((cents) => wholeCents(cents, "Line provider price"));
  const totalProvider = lineProviderCents.reduce((sum, cents) => sum + BigInt(cents), BigInt(0));
  if (totalProvider === BigInt(0)) {
    if (feeCents === 0) return lineProviderCents.map(() => 0);
    throw new RangeError("A fee cannot be spread across lines with no provider price");
  }
  const fee = BigInt(feeCents);
  const shares = lineProviderCents.map((cents, index) => {
    const exact = BigInt(cents) * fee;
    return { index, base: exact / totalProvider, remainder: exact % totalProvider };
  });
  let leftover = fee - shares.reduce((sum, share) => sum + share.base, BigInt(0));
  const order = [...shares].sort((a, b) => (a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1));
  const result = shares.map((share) => share.base);
  for (const share of order) {
    if (leftover === BigInt(0)) break;
    result[share.index] += BigInt(1);
    leftover -= BigInt(1);
  }
  return result.map(Number);
}
