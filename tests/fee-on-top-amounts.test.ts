import { describe, expect, it } from "vitest";
import {
  feeConfigFromTerms,
  maximumWithPerChargeFees,
  feeTermsFingerprint,
  recurringChargeLines,
  visitChargeAmounts,
} from "@/lib/fee-on-top-amounts";

const LAUNCH = { feeBps: 1000, feeMinCents: 200 };

describe("visitChargeAmounts", () => {
  it("charges the resident provider price plus fee and pays the provider in full", () => {
    expect(visitChargeAmounts(3_250, LAUNCH, 0)).toEqual({
      amountCents: 3_575, platformFeeCents: 325, providerAmountCents: 3_250, hoaShareCents: 0,
    });
  });

  it("funds a 2% HOA share from the fee, computed on the resident total as the database requires", () => {
    const row = visitChargeAmounts(10_000, LAUNCH, 200);
    expect(row).toEqual({ amountCents: 11_000, platformFeeCents: 1_000, providerAmountCents: 10_000, hoaShareCents: 220 });
    expect(row.hoaShareCents).toBeLessThanOrEqual(row.platformFeeCents);
  });

  it("keeps every stored row inside the database rules", () => {
    for (const provider of [50, 1_000, 1_799, 1_800, 2_000, 2_001, 3_333, 12_345, 99_999]) {
      for (const hoa of [0, 1, 150, 200]) {
        const row = visitChargeAmounts(provider, LAUNCH, hoa);
        expect(row.providerAmountCents).toBe(row.amountCents - row.platformFeeCents);
        expect(row.platformFeeCents).toBeLessThanOrEqual(row.amountCents);
        expect(row.hoaShareCents).toBe(Math.floor((row.amountCents * hoa) / 10_000));
        expect(row.hoaShareCents).toBeLessThanOrEqual(row.platformFeeCents);
      }
    }
  });

  it("applies the $2 minimum to a small visit", () => {
    expect(visitChargeAmounts(1_500, LAUNCH, 0)).toEqual({ amountCents: 1_700, platformFeeCents: 200, providerAmountCents: 1_500, hoaShareCents: 0 });
  });

  it("rejects an HOA share above the 2% cap", () => {
    for (const bps of [201, 500, -1, 1.5]) expect(() => visitChargeAmounts(10_000, LAUNCH, bps)).toThrow(RangeError);
  });
});

describe("recurringChargeLines", () => {
  it("applies the $2 minimum once per charge, not once per visit", () => {
    const lines = recurringChargeLines([500, 500, 500, 500], LAUNCH, 0);
    expect(lines.map((line) => line.feeCents)).toEqual([50, 50, 50, 50]);
    expect(lines.reduce((sum, line) => sum + line.feeCents, 0)).toBe(200);
  });

  it("charges 10% on a monthly pool plan and keeps each line consistent", () => {
    const lines = recurringChargeLines([3_250, 3_250, 3_250, 3_250], LAUNCH, 200);
    expect(lines).toEqual(Array(4).fill({ grossCents: 3_575, feeCents: 325, providerCents: 3_250, hoaCents: 71 }));
  });

  it("keeps grossCents = providerCents + feeCents and hoaCents within the fee on uneven lines", () => {
    const lines = recurringChargeLines([1_001, 333, 1, 7_777], LAUNCH, 200);
    expect(lines.reduce((sum, line) => sum + line.feeCents, 0)).toBe(911);
    for (const line of lines) {
      expect(line.providerCents).toBe(line.grossCents - line.feeCents);
      expect(line.hoaCents).toBeGreaterThanOrEqual(0);
      expect(line.hoaCents).toBeLessThanOrEqual(line.feeCents);
    }
  });

  it("rejects an HOA share above the 2% cap", () => {
    expect(() => recurringChargeLines([1_000], LAUNCH, 201)).toThrow(RangeError);
  });
});

describe("feeTermsFingerprint", () => {
  it("changes when either fee setting changes", () => {
    const base = feeTermsFingerprint(LAUNCH);
    expect(base).toBe("bundleen-fee-on-top:1000bps:min200");
    expect(feeTermsFingerprint({ feeBps: 900, feeMinCents: 200 })).not.toBe(base);
    expect(feeTermsFingerprint({ feeBps: 1000, feeMinCents: 250 })).not.toBe(base);
  });
});

describe("maximumWithPerChargeFees", () => {
  it("never exceeds the bound when the same maximum is charged in fewer pieces", () => {
    for (const cap of [1_999, 6_000, 13_000, 52_001]) {
      const bound = maximumWithPerChargeFees(cap, 5, LAUNCH);
      for (const fewer of [1, 2, 3, 4, 5]) expect(maximumWithPerChargeFees(cap, fewer, LAUNCH)).toBeLessThanOrEqual(bound);
    }
  });

  it("adds 10% per visit to a $130 x 4 maximum", () => {
    expect(maximumWithPerChargeFees(52_000, 4, LAUNCH)).toBe(57_200);
  });

  it("adds the $2 minimum per visit when visits are small", () => {
    expect(maximumWithPerChargeFees(6_000, 4, LAUNCH)).toBe(6_800);
  });

  it("splits uneven cents the way the charge path does", () => {
    expect(maximumWithPerChargeFees(10_001, 2, LAUNCH)).toBe(5_001 + 500 + 5_000 + 500);
  });
});

describe("feeConfigFromTerms", () => {
  it("reads back the settings saved in a consent's terms", () => {
    expect(feeConfigFromTerms("completed-visit-charge-v2;bundleen-fee-on-top:1000bps:min200", "completed-visit-charge-v2")).toEqual(LAUNCH);
    expect(feeConfigFromTerms("capped-completed-visit-v2;bundleen-fee-on-top:900bps:min250", "capped-completed-visit-v2")).toEqual({ feeBps: 900, feeMinCents: 250 });
  });

  it("returns null for older terms and for another consent type's terms", () => {
    expect(feeConfigFromTerms("completed-visit-charge-v1", "completed-visit-charge-v2")).toBeNull();
    expect(feeConfigFromTerms("capped-completed-visit-v2;bundleen-fee-on-top:1000bps:min200", "completed-visit-charge-v2")).toBeNull();
    expect(feeConfigFromTerms("completed-visit-charge-v2;bundleen-fee-on-top:99999bps:min200", "completed-visit-charge-v2")).toBeNull();
  });
});

describe("database guards", () => {
  it("refuses an HOA share larger than the fee instead of failing in the database", () => {
    expect(() => visitChargeAmounts(10_000, { feeBps: 100, feeMinCents: 0 }, 200)).toThrow(RangeError);
    expect(() => recurringChargeLines([10_000], { feeBps: 100, feeMinCents: 0 }, 200)).toThrow(RangeError);
  });

  it("refuses totals that do not fit the database's integer columns", () => {
    expect(() => visitChargeAmounts(2_000_000_000, LAUNCH, 0)).toThrow(RangeError);
    expect(() => recurringChargeLines([1_000_000_000, 1_000_000_000], LAUNCH, 0)).toThrow(RangeError);
  });
});
