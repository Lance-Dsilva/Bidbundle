import { describe, expect, it } from "vitest";

import { allocateFeeAcrossLines, bundleenFeeCents, priceCharge } from "@/lib/resident-price";

const LAUNCH = { feeBps: 1000, feeMinCents: 200 };

describe("Bundleen fee added on top of the provider price (#137)", () => {
  it("matches the #137 example receipt: $130 provider + $13 fee = $143", () => {
    expect(priceCharge(13_000, LAUNCH)).toEqual({
      providerCents: 13_000,
      feeCents: 1_300,
      taxCents: 0,
      totalCents: 14_300,
    });
  });

  it("charges the $2 minimum when 10% would be less", () => {
    expect(bundleenFeeCents(1_000, LAUNCH)).toBe(200);
    expect(bundleenFeeCents(1_995, LAUNCH)).toBe(200);
    expect(bundleenFeeCents(2_000, LAUNCH)).toBe(200);
  });

  it("still charges the minimum when the percentage is set to zero", () => {
    expect(bundleenFeeCents(5_000, { feeBps: 0, feeMinCents: 200 })).toBe(200);
  });

  it("rounds the percentage fee to the nearest cent, halves up", () => {
    expect(bundleenFeeCents(2_005, LAUNCH)).toBe(201); // 200.5 -> 201
    expect(bundleenFeeCents(2_004, LAUNCH)).toBe(200); // 200.4 -> 200
    expect(bundleenFeeCents(12_345, LAUNCH)).toBe(1_235); // 1234.5 -> 1235
  });

  it("never charges a fee on a zero-dollar charge", () => {
    expect(priceCharge(0, LAUNCH)).toEqual({ providerCents: 0, feeCents: 0, taxCents: 0, totalCents: 0 });
  });

  it("always passes the provider price through unchanged", () => {
    for (const providerCents of [1, 199, 2_005, 11_500, 13_500, 15_500, 17_000, 1_000_000]) {
      const charge = priceCharge(providerCents, LAUNCH, { taxCents: 37 });
      expect(charge.providerCents).toBe(providerCents);
      expect(charge.totalCents).toBe(providerCents + charge.feeCents + 37);
    }
  });

  it("adds sales tax as its own line", () => {
    expect(priceCharge(3_410, LAUNCH, { taxCents: 309 })).toEqual({
      providerCents: 3_410,
      feeCents: 341,
      taxCents: 309,
      totalCents: 4_060,
    });
  });

  it("rejects amounts that are not whole, nonnegative cents", () => {
    for (const bad of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => priceCharge(bad, LAUNCH)).toThrow(RangeError);
    }
    expect(() => priceCharge(100, LAUNCH, { taxCents: -1 })).toThrow(RangeError);
    expect(() => bundleenFeeCents(100, { feeBps: 10.5, feeMinCents: 200 })).toThrow(RangeError);
    expect(() => bundleenFeeCents(100, { feeBps: 10_001, feeMinCents: 200 })).toThrow(RangeError);
    expect(() => bundleenFeeCents(100, { feeBps: 1000, feeMinCents: -5 })).toThrow(RangeError);
  });

  it("stays exact for very large amounts", () => {
    const providerCents = 900_000_000_000_000;
    expect(priceCharge(providerCents, LAUNCH).feeCents).toBe(90_000_000_000_000);
    expect(() => priceCharge(Number.MAX_SAFE_INTEGER, LAUNCH)).toThrow(RangeError);
  });
});

describe("spreading one monthly fee across visit lines", () => {
  it("sums exactly to the charge fee", () => {
    const lines = [3_250, 3_250, 3_250, 3_250];
    const fee = priceCharge(13_000, LAUNCH).feeCents;
    const parts = allocateFeeAcrossLines(lines, fee);
    expect(parts).toEqual([325, 325, 325, 325]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(fee);
  });

  it("places leftover cents on the largest remainders, earliest line first on ties", () => {
    expect(allocateFeeAcrossLines([100, 100, 100], 200)).toEqual([67, 67, 66]);
    expect(allocateFeeAcrossLines([1, 1, 1], 200)).toEqual([67, 67, 66]);
    expect(allocateFeeAcrossLines([500, 250, 250], 201)).toEqual([101, 50, 50]);
  });

  it("spreads a $2 monthly minimum across uneven visits exactly", () => {
    const parts = allocateFeeAcrossLines([1_000, 500, 499], 200);
    expect(parts).toEqual([100, 50, 50]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(200);
  });

  it("keeps a zero-price line fee-free when others carry the fee", () => {
    expect(allocateFeeAcrossLines([0, 1_000], 200)).toEqual([0, 200]);
    expect(allocateFeeAcrossLines([0, 1, 1], 1)).toEqual([0, 1, 0]);
  });

  it("rejects impossible splits", () => {
    expect(() => allocateFeeAcrossLines([], 100)).toThrow(RangeError);
    expect(() => allocateFeeAcrossLines([0, 0], 100)).toThrow(RangeError);
    expect(() => allocateFeeAcrossLines([100, -1], 10)).toThrow(RangeError);
    expect(allocateFeeAcrossLines([0, 0], 0)).toEqual([0, 0]);
  });
});
