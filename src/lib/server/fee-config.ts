import "server-only";

import type { FeeConfig } from "@/lib/resident-price";

/**
 * Launch defaults from #137: 10% on top of the provider price, $2 minimum.
 *
 * `PLATFORM_FEE_BPS` (the old fee taken out of the provider's price) is retired
 * and ignored; every charge path reads these settings instead (#137, part 2).
 */
const DEFAULT_FEE_BPS = 1000;
const DEFAULT_FEE_MIN_CENTS = 200;
/** Guard rails so a typo in an environment variable can't overcharge residents. */
// Stored recurring charges allow feeBps up to 1000, so a higher setting could
// never be saved. Raising it needs a reviewed migration first.
const MAX_FEE_BPS = 1000;
const MAX_FEE_MIN_CENTS = 1000;

export class FeeConfigError extends Error {
  readonly status = 503;
  constructor(message: string) {
    super(message);
    this.name = "FeeConfigError";
  }
}

function readSetting(raw: string | undefined, fallback: number, max: number, name: string): number {
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw)) throw new FeeConfigError(`${name} must be a whole number.`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value > max) throw new FeeConfigError(`${name} must be at most ${max}.`);
  return value;
}

/**
 * Reads the current Bundleen fee settings for new quotes and new consents.
 * Charges must use the settings saved with the resident's consent, so a later
 * change never charges a fee the resident did not see (PR 2 of #137).
 * Invalid values throw FeeConfigError (status 503); callers translate it into
 * their route error type rather than falling back to a default.
 */
export function readFeeConfig(env: Record<string, string | undefined> = process.env): FeeConfig {
  return {
    feeBps: readSetting(env.BUNDLEEN_FEE_BPS, DEFAULT_FEE_BPS, MAX_FEE_BPS, "BUNDLEEN_FEE_BPS"),
    feeMinCents: readSetting(env.BUNDLEEN_FEE_MIN_CENTS, DEFAULT_FEE_MIN_CENTS, MAX_FEE_MIN_CENTS, "BUNDLEEN_FEE_MIN_CENTS"),
  };
}
