import { describe, expect, it } from "vitest";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { baselineAnswers, residentQuote } from "@/lib/service-templates/resident-quote";
import { parseRateCard } from "@/lib/service-templates/schema";

const pool = getServiceTemplate("pool_care")!;
const card = parseRateCard(pool, {
  serviceKey: "pool_care",
  tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 },
  adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } },
});
const LAUNCH = { feeBps: 1000, feeMinCents: 200 };
const basic = { pool_size: "standard", spa: "no" };

describe("residentQuote (#122 part 2)", () => {
  it("adds Bundleen's fee on top of the provider price for the group size", () => {
    expect(residentQuote(pool, card, 4, basic, LAUNCH)).toEqual({
      homeCount: 4, tierLabel: "3–5 homes", priceUnit: "per_home_per_month", providerCents: 17_000, feeCents: 1_700, totalCents: 18_700,
    });
  });

  it("includes the resident's options", () => {
    expect(residentQuote(pool, card, 12, { pool_size: "large", spa: "yes" }, LAUNCH)).toMatchObject({
      tierLabel: "10–19 homes", providerCents: 17_500, feeCents: 1_750, totalCents: 19_250,
    });
  });

  it.each([1, 2])("starts service with %i home(s) at the 3–5 home price (owner decision)", (homes) => {
    expect(residentQuote(pool, card, homes, basic, LAUNCH)).toMatchObject({ homeCount: homes, tierLabel: "3–5 homes", totalCents: 18_700 });
  });

  it("drops as more homes join", () => {
    expect([3, 6, 10, 20].map((homes) => residentQuote(pool, card, homes, basic, LAUNCH).totalCents)).toEqual([18_700, 17_050, 14_850, 12_650]);
  });

  it.each([0, -1, 1.5])("refuses %s homes", (homes) => {
    expect(() => residentQuote(pool, card, homes, basic, LAUNCH)).toThrow(RangeError);
  });

  it("refuses missing or unknown answers", () => {
    expect(() => residentQuote(pool, card, 4, { pool_size: "standard" }, LAUNCH)).toThrow(RangeError);
    expect(() => residentQuote(pool, card, 4, { pool_size: "olympic", spa: "no" }, LAUNCH)).toThrow(RangeError);
  });

  it("gives the cheapest home's answers for a starting price", () => {
    expect(baselineAnswers(pool)).toEqual(basic);
  });
});
