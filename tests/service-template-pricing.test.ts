import { describe, expect, it } from "vitest";
import { neighborTierFor, providerPriceCents } from "@/lib/service-templates/pricing";
import { parseRateCard } from "@/lib/service-templates/schema";
import { getServiceTemplate } from "@/lib/service-templates/catalog";

const pool = getServiceTemplate("pool_care")!;
const rateCard = parseRateCard(pool, {
  serviceKey: "pool_care",
  tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 },
  adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } },
});
const basic = { pool_size: "standard", spa: "no" };

describe("neighborTierFor", () => {
  it.each([
    [0, null], [2, null], [3, "3_5"], [5, "3_5"], [6, "6_9"], [9, "6_9"],
    [10, "10_19"], [19, "10_19"], [20, "20_plus"], [10_000, "20_plus"],
  ])("%i homes -> %s", (homes, key) => {
    expect(neighborTierFor(homes)?.key ?? null).toBe(key);
  });

  it.each([-1, 2.5, Number.NaN])("rejects %s homes", (homes) => {
    expect(() => neighborTierFor(homes)).toThrow(RangeError);
  });
});

describe("providerPriceCents (#121)", () => {
  it("is the tier price for a standard home", () => {
    expect(providerPriceCents(pool, rateCard, 4, basic)).toEqual({
      serviceKey: "pool_care", tierKey: "3_5", tierCents: 17_000, adjustmentCents: 0, adjustments: [], providerCents: 17_000, priceUnit: "per_home_per_month",
    });
  });

  it("adds each answer's fixed price exactly", () => {
    expect(providerPriceCents(pool, rateCard, 12, { pool_size: "large", spa: "yes" })).toMatchObject({
      tierKey: "10_19", tierCents: 13_500, adjustmentCents: 4_000, providerCents: 17_500,
    });
  });

  it("goes down as more homes join", () => {
    const prices = [3, 6, 10, 20].map((homes) => providerPriceCents(pool, rateCard, homes, basic).providerCents);
    expect(prices).toEqual([17_000, 15_500, 13_500, 11_500]);
  });

  it("refuses fewer than 3 homes", () => {
    expect(() => providerPriceCents(pool, rateCard, 2, basic)).toThrow("at least 3 homes");
  });

  it.each([
    ["a missing answer", { pool_size: "standard" }],
    ["an unknown answer", { pool_size: "olympic", spa: "no" }],
    ["an unknown question", { ...basic, heater: "yes" }],
  ])("refuses %s", (_name, answers) => {
    expect(() => providerPriceCents(pool, rateCard, 4, answers)).toThrow(RangeError);
  });

  it("refuses a rate card for another service", () => {
    expect(() => providerPriceCents(pool, { ...rateCard, serviceKey: "lawn_weekly" }, 4, basic)).toThrow(RangeError);
  });

  it("refuses an unchecked rate card with a negative, missing or oversized price", () => {
    const negative = { ...rateCard, tierCents: { ...rateCard.tierCents, "3_5": -5_000 } };
    expect(() => providerPriceCents(pool, negative, 4, basic)).toThrow("tier price is invalid");
    const missing = { ...rateCard, tierCents: { ...rateCard.tierCents } } as typeof rateCard;
    delete (missing.tierCents as Partial<typeof rateCard.tierCents>)["3_5"];
    expect(() => providerPriceCents(pool, missing, 4, basic)).toThrow("no price for 3_5 homes");
    const badAnswer = { ...rateCard, adjustmentCents: { ...rateCard.adjustmentCents, spa: { yes: -1 } } };
    expect(() => providerPriceCents(pool, badAnswer, 4, { pool_size: "standard", spa: "yes" })).toThrow("valid price for this answer");
    const oversizedTier = { ...rateCard, tierCents: { ...rateCard.tierCents, "3_5": 50_000_001 } };
    expect(() => providerPriceCents(pool, oversizedTier, 4, basic)).toThrow("tier price is invalid");
    const oversizedAnswer = { ...rateCard, adjustmentCents: { ...rateCard.adjustmentCents, spa: { yes: 50_000_001 } } };
    expect(() => providerPriceCents(pool, oversizedAnswer, 4, { pool_size: "standard", spa: "yes" })).toThrow("valid price for this answer");
  });
});
