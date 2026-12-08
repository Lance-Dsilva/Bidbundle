import { describe, expect, it } from "vitest";
import { neighborTierFor, providerPriceCents } from "@/lib/service-templates/pricing";
import { parseRateCard } from "@/lib/service-templates/schema";
import { getServiceTemplate } from "@/lib/service-templates/catalog";

const pool = getServiceTemplate("pool_weekly")!;
const rateCard = parseRateCard(pool, {
  serviceKey: "pool_weekly",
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
      serviceKey: "pool_weekly", tierKey: "3_5", tierCents: 17_000, adjustmentCents: 0, providerCents: 17_000, priceUnit: "per_home_per_month",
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

  it("returns integer cents that compose with a fee added on top", () => {
    const { providerCents } = providerPriceCents(pool, rateCard, 7, { pool_size: "large", spa: "no" });
    expect(Number.isSafeInteger(providerCents)).toBe(true);
    // Shape check only: the real fee helper lives in #137 (src/lib/resident-price.ts).
    const feeCents = Math.max(Math.round(providerCents / 10), 200);
    expect(providerCents + feeCents).toBe(19_800);
  });
});
