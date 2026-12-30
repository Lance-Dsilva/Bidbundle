import { describe, expect, it } from "vitest";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { answerPrices, baselineAnswers, residentQuote, residentTierQuotes } from "@/lib/service-templates/resident-quote";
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
      homeCount: 4, tierKey: "3_5", tierLabel: "3–5 homes", priceUnit: "per_home_per_month", providerCents: 17_000, feeCents: 1_700, totalCents: 18_700,
      lines: [
        { kind: "tier", label: "Provider price for 3–5 homes", cents: 17_000 },
        { kind: "fee", label: "Bundleen fee", cents: 1_700 },
        { kind: "tax", label: "Sales tax", cents: 0 },
      ],
      visitsPerYear: null, monthlyEstimateCents: null,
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

describe("exact all-in quote (#118)", () => {
  const large = { pool_size: "large", spa: "yes" };

  it("itemises the provider tier price, each option and Bundleen's fee, and the lines add up to the total", () => {
    const quote = residentQuote(pool, card, 7, large, LAUNCH);
    expect(quote.lines).toEqual([
      { kind: "tier", label: "Provider price for 6–9 homes", cents: 15_500 },
      { kind: "option", label: "Pool size: Large", cents: 2_500 },
      { kind: "option", label: "Attached spa: Yes", cents: 1_500 },
      { kind: "fee", label: "Bundleen fee", cents: 1_950 },
      { kind: "tax", label: "Sales tax", cents: 0 },
    ]);
    expect(quote.lines.reduce((sum, line) => sum + line.cents, 0)).toBe(quote.totalCents);
    expect(quote.totalCents).toBe(21_450);
  });

  it("leaves out baseline answers, which add nothing", () => {
    expect(residentQuote(pool, card, 7, basic, LAUNCH).lines.map((line) => line.kind)).toEqual(["tier", "fee", "tax"]);
  });

  it("prices the same home at every group size, using the same calculation as the current quote", () => {
    const tiers = residentTierQuotes(pool, card, large, LAUNCH);
    expect(tiers.map(({ tierKey, tierLabel, minHomes, providerCents, feeCents, totalCents }) => ({ tierKey, tierLabel, minHomes, providerCents, feeCents, totalCents }))).toEqual([
      { tierKey: "3_5", tierLabel: "3–5 homes", minHomes: 3, providerCents: 21_000, feeCents: 2_100, totalCents: 23_100 },
      { tierKey: "6_9", tierLabel: "6–9 homes", minHomes: 6, providerCents: 19_500, feeCents: 1_950, totalCents: 21_450 },
      { tierKey: "10_19", tierLabel: "10–19 homes", minHomes: 10, providerCents: 17_500, feeCents: 1_750, totalCents: 19_250 },
      { tierKey: "20_plus", tierLabel: "20+ homes", minHomes: 20, providerCents: 15_500, feeCents: 1_550, totalCents: 17_050 },
    ]);
    for (const tier of tiers) {
      const { homeCount: _homes, ...same } = residentQuote(pool, card, tier.minHomes, large, LAUNCH);
      expect(tier).toMatchObject(same);
    }
  });

  it("applies the $2 minimum fee at every tier", () => {
    const cheap = parseRateCard(pool, { serviceKey: "pool_care", tierCents: { "3_5": 1_500, "6_9": 1_200, "10_19": 1_000, "20_plus": 900 }, adjustmentCents: { pool_size: { large: 0 }, spa: { yes: 0 } } });
    expect(residentTierQuotes(pool, cheap, basic, LAUNCH).map((tier) => tier.feeCents)).toEqual([200, 200, 200, 200]);
  });
});

describe("gardener: priced per visit, frequency chosen by the home (#128)", () => {
  const gardener = getServiceTemplate("gardener")!;
  const yardCard = parseRateCard(gardener, {
    serviceKey: "gardener", tierCents: { "3_5": 6_000, "6_9": 5_500, "10_19": 5_000, "20_plus": 4_500 },
    adjustmentCents: { lawn_size: { small: 500, medium: 1_000, large: 2_000 }, shrubs: { up_to_5: 500, from_6_to_10: 1_000, from_11_to_20: 2_000, over_20: 3_000 }, weed_beds: { front: 800, back: 800, front_and_back: 1_500 } },
  });
  const yard = { lawn_size: "medium", shrubs: "from_6_to_10", weed_beds: "front" };

  it("charges the same per visit at any frequency, and estimates the month from the visits a year", () => {
    // 4 homes: 6,000 + 1,000 + 1,000 + 800 = 8,800 per visit + 10% fee = 9,680
    const at = (frequency: string) => residentQuote(gardener, yardCard, 4, { frequency, ...yard }, LAUNCH);
    expect([at("monthly"), at("every_2_weeks"), at("weekly")].map((q) => [q.totalCents, q.visitsPerYear, q.monthlyEstimateCents])).toEqual([
      [9_680, 12, 9_680], [9_680, 26, 20_973], [9_680, 52, 41_947],
    ]);
    expect(at("weekly").lines.map((line) => line.label)).toEqual(["Provider price for 3–5 homes", "Lawn size: Medium (1,500 to 4,000 sq ft)", "Bushes and hedges to trim: 6 to 10", "Beds to weed: Front beds", "Bundleen fee", "Sales tax"]);
  });

  it("needs a frequency", () => {
    expect(() => residentQuote(gardener, yardCard, 4, { frequency: "daily", ...yard }, LAUNCH)).toThrow();
  });
});

describe("answerPrices: what each answer adds, all-in (#118 follow-up)", () => {
  it("shows each option's all-in difference from that question's base answer, other answers held", () => {
    // 4 homes, small pool, no spa: 17,000 + 1,700 = 18,700. Large pool: 19,500 + 1,950 = 21,450, so +2,750.
    expect(answerPrices(pool, card, 4, basic, LAUNCH)).toEqual({
      pool_size: { standard: { addsCents: 0 }, large: { addsCents: 2_750 } },
      spa: { no: { addsCents: 0 }, yes: { addsCents: 1_650 } },
    });
  });

  it("measures each answer with the resident's other answers as chosen, fee included", () => {
    const answers = { pool_size: "large", spa: "yes" };
    const prices = answerPrices(pool, card, 4, answers, LAUNCH);
    const total = (a: Record<string, string>) => residentQuote(pool, card, 4, a, LAUNCH).totalCents;
    expect(prices.spa.yes.addsCents).toBe(total(answers) - total({ ...answers, spa: "no" }));
    expect(prices.pool_size.large.addsCents).toBe(total(answers) - total({ ...answers, pool_size: "standard" }));
  });

  it("shows the monthly estimate for each frequency instead of a price, since frequency adds no price per visit", () => {
    const gardener = getServiceTemplate("gardener")!;
    const yardCard = parseRateCard(gardener, {
      serviceKey: "gardener", tierCents: { "3_5": 6_000, "6_9": 5_500, "10_19": 5_000, "20_plus": 4_500 },
      adjustmentCents: { lawn_size: { small: 500, medium: 1_000, large: 2_000 }, shrubs: { up_to_5: 500, from_6_to_10: 1_000, from_11_to_20: 2_000, over_20: 3_000 }, weed_beds: { front: 800, back: 800, front_and_back: 1_500 } },
    });
    const prices = answerPrices(gardener, yardCard, 4, { frequency: "weekly", lawn_size: "medium", shrubs: "from_6_to_10", weed_beds: "front" }, LAUNCH);
    // 8,800 per visit + 880 fee = 9,680
    expect(prices.frequency).toEqual({
      monthly: { addsCents: 0, monthlyEstimateCents: 9_680 },
      every_2_weeks: { addsCents: 0, monthlyEstimateCents: 20_973 },
      weekly: { addsCents: 0, monthlyEstimateCents: 41_947 },
    });
    // Lawn: medium vs none is +1,000 provider + 100 fee per visit.
    expect(prices.lawn_size.medium.addsCents).toBe(1_100);
    expect(prices.lawn_size.none).toEqual({ addsCents: 0 });
  });
});
