import { describe, expect, it } from "vitest";

import { FeeConfigError, readFeeConfig } from "@/lib/server/fee-config";

describe("Bundleen fee configuration (#137)", () => {
  it("defaults to 10% with a $2 minimum", () => {
    expect(readFeeConfig({})).toEqual({ feeBps: 1000, feeMinCents: 200 });
  });

  it("reads explicit values", () => {
    expect(readFeeConfig({ BUNDLEEN_FEE_BPS: "1200", BUNDLEEN_FEE_MIN_CENTS: "250" })).toEqual({ feeBps: 1200, feeMinCents: 250 });
    expect(readFeeConfig({ BUNDLEEN_FEE_BPS: "0", BUNDLEEN_FEE_MIN_CENTS: "0" })).toEqual({ feeBps: 0, feeMinCents: 0 });
  });

  it("fails closed on anything that is not plain digits", () => {
    for (const bad of ["", " 1000", "10%", "1e3", "-100", "1000.5", "0x10"]) {
      expect(() => readFeeConfig({ BUNDLEEN_FEE_BPS: bad })).toThrow(FeeConfigError);
      expect(() => readFeeConfig({ BUNDLEEN_FEE_MIN_CENTS: bad })).toThrow(FeeConfigError);
    }
  });

  it("refuses a fee above 20% or a minimum above $10", () => {
    expect(() => readFeeConfig({ BUNDLEEN_FEE_BPS: "2001" })).toThrow(FeeConfigError);
    expect(() => readFeeConfig({ BUNDLEEN_FEE_MIN_CENTS: "1001" })).toThrow(FeeConfigError);
    expect(readFeeConfig({ BUNDLEEN_FEE_BPS: "2000", BUNDLEEN_FEE_MIN_CENTS: "1000" })).toEqual({ feeBps: 2000, feeMinCents: 1000 });
  });

  it("ignores the legacy PLATFORM_FEE_BPS, which still means a deducted fee", () => {
    expect(readFeeConfig({ PLATFORM_FEE_BPS: "500" })).toEqual({ feeBps: 1000, feeMinCents: 200 });
  });

  it("reports a 503 so charge paths stop instead of guessing", () => {
    try {
      readFeeConfig({ BUNDLEEN_FEE_BPS: "abc" });
      throw new Error("expected a FeeConfigError");
    } catch (error) {
      expect(error).toBeInstanceOf(FeeConfigError);
      expect((error as FeeConfigError).status).toBe(503);
    }
  });
});
