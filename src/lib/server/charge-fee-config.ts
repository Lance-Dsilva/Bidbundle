import "server-only";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { FeeConfigError, readFeeConfig } from "@/lib/server/fee-config";
import { feeTermsFingerprint } from "@/lib/fee-on-top-amounts";
import type { FeeConfig } from "@/lib/resident-price";

/** Fee settings for a charge or consent, with errors in the routes' own type. */
export function chargeFeeConfig(): FeeConfig {
  try {
    return readFeeConfig();
  } catch (error) {
    if (error instanceof FeeConfigError) throw new HoaWorkflowError("Bundleen fee settings are unavailable.", 503);
    throw error;
  }
}

export function currentFeeTerms() {
  return feeTermsFingerprint(chargeFeeConfig());
}

/** Run a pure amount calculation; an amount it cannot price stops for review (409). */
export function withFeeReview<T>(calculate: () => T): T {
  try {
    return calculate();
  } catch (error) {
    if (error instanceof RangeError) throw new HoaWorkflowError("This charge requires billing review.", 409);
    throw error;
  }
}

/** Capped-enrollment consent terms; the fee settings are part of the stored version. */
export function enrollmentTermsVersion(config: FeeConfig) {
  return `capped-completed-visit-v2;${feeTermsFingerprint(config)}`;
}
