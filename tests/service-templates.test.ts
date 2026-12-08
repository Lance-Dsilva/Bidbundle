import { describe, expect, it } from "vitest";
import { SERVICE_CATEGORIES } from "@/lib/service-categories";
import { NEIGHBOR_TIERS, parseRateCard, serviceTemplateSchema } from "@/lib/service-templates/schema";
import { SERVICE_TEMPLATES, getServiceTemplate } from "@/lib/service-templates/catalog";

const pool = () => structuredClone(getServiceTemplate("pool_weekly")!);

describe("neighbor tiers (#121)", () => {
  it("are the same four bands for every service, starting at 3 homes", () => {
    expect(NEIGHBOR_TIERS).toEqual([
      { key: "3_5", minHomes: 3, maxHomes: 5 },
      { key: "6_9", minHomes: 6, maxHomes: 9 },
      { key: "10_19", minHomes: 10, maxHomes: 19 },
      { key: "20_plus", minHomes: 20, maxHomes: null },
    ]);
  });
});

describe("service template catalog", () => {
  it("stores pool care as data that passes the shared schema", () => {
    const template = getServiceTemplate("pool_weekly");
    expect(template).toMatchObject({
      version: 1, serviceKey: "pool_weekly", displayName: "Weekly pool care", category: "pool_care",
      frequency: { cadence: "weekly", season: "year_round" }, priceUnit: "per_home_per_month",
    });
    expect(template!.priceQuestions.map((q) => q.key)).toEqual(["pool_size", "spa"]);
    expect(template!.scope).toContain("All chemicals included");
    expect(template!.notIncluded).toContain("Equipment repair");
    expect(template!.proofPerVisit).toContain("Chlorine and pH readings");
  });

  it("only uses existing provider-matching categories", () => {
    for (const template of SERVICE_TEMPLATES) expect(SERVICE_CATEGORIES).toContain(template.category);
  });

  it("has unique service keys", () => {
    const keys = SERVICE_TEMPLATES.map((t) => t.serviceKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("returns undefined for an unknown service", () => {
    expect(getServiceTemplate("teleportation")).toBeUndefined();
  });
});

describe("serviceTemplateSchema", () => {
  it.each([
    ["no price questions", (t: ReturnType<typeof pool>) => { t.priceQuestions = []; }],
    ["five price questions", (t: ReturnType<typeof pool>) => { t.priceQuestions = Array.from({ length: 5 }, (_, i) => ({ ...t.priceQuestions[0], key: `q${i}` })); }],
    ["duplicate question keys", (t: ReturnType<typeof pool>) => { t.priceQuestions[1] = { ...t.priceQuestions[1], key: "pool_size" }; }],
    ["duplicate answer keys", (t: ReturnType<typeof pool>) => { t.priceQuestions[0].answers[1] = { ...t.priceQuestions[0].answers[1], key: "standard" }; }],
    ["no baseline answer", (t: ReturnType<typeof pool>) => { t.priceQuestions[0].answers = t.priceQuestions[0].answers.map((a) => ({ key: a.key, label: a.label })); }],
    ["two baseline answers", (t: ReturnType<typeof pool>) => { t.priceQuestions[0].answers = t.priceQuestions[0].answers.map((a) => ({ ...a, baseline: true })); }],
    ["a category providers can't be matched on", (t: ReturnType<typeof pool>) => { (t as { category: string }).category = "mosquito"; }],
    ["an empty scope", (t: ReturnType<typeof pool>) => { t.scope = []; }],
    ["an unknown extra field", (t: ReturnType<typeof pool>) => { (t as Record<string, unknown>).discountCode = "x"; }],
    ["a bad service key", (t: ReturnType<typeof pool>) => { t.serviceKey = "Pool Weekly!"; }],
    ["an invalid season", (t: ReturnType<typeof pool>) => { (t.frequency as { season: unknown }).season = { startMonth: 0, endMonth: 13 }; }],
  ])("rejects %s", (_name, mutate) => {
    const template = pool();
    mutate(template);
    expect(serviceTemplateSchema.safeParse(template).success).toBe(false);
  });

  it("accepts a seasonal service", () => {
    const template = pool();
    template.frequency = { cadence: "every_2_weeks", season: { startMonth: 3, endMonth: 10 } };
    expect(serviceTemplateSchema.safeParse(template).success).toBe(true);
  });
});

describe("parseRateCard", () => {
  const card = () => ({
    serviceKey: "pool_weekly",
    tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 },
    adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } },
  });

  it("accepts one price per tier plus a fixed price per non-baseline answer", () => {
    expect(parseRateCard(pool(), card())).toEqual(card());
  });

  it.each([
    ["a missing tier", (c: ReturnType<typeof card>) => { delete (c.tierCents as Record<string, number>)["20_plus"]; }],
    ["an extra tier", (c: ReturnType<typeof card>) => { (c.tierCents as Record<string, number>)["1_2"] = 20_000; }],
    ["fractional cents", (c: ReturnType<typeof card>) => { c.tierCents["3_5"] = 170.5; }],
    ["a zero tier price", (c: ReturnType<typeof card>) => { c.tierCents["20_plus"] = 0; }],
    ["a price that rises as more homes join", (c: ReturnType<typeof card>) => { c.tierCents["10_19"] = 16_000; }],
    ["a missing answer price", (c: ReturnType<typeof card>) => { c.adjustmentCents.spa = {} as never; }],
    ["a price for the baseline answer", (c: ReturnType<typeof card>) => { (c.adjustmentCents.pool_size as Record<string, number>).standard = 100; }],
    ["a negative adjustment", (c: ReturnType<typeof card>) => { c.adjustmentCents.spa.yes = -100; }],
    ["an unknown question", (c: ReturnType<typeof card>) => { (c.adjustmentCents as Record<string, unknown>).heater = { yes: 100 }; }],
    ["another service's card", (c: ReturnType<typeof card>) => { c.serviceKey = "lawn_weekly"; }],
    ["an overflowing price", (c: ReturnType<typeof card>) => { c.tierCents["3_5"] = Number.MAX_SAFE_INTEGER; }],
  ])("rejects %s", (_name, mutate) => {
    const value = card();
    mutate(value);
    expect(() => parseRateCard(pool(), value)).toThrow();
  });

  it("allows equal prices across neighboring tiers", () => {
    const value = card();
    value.tierCents["6_9"] = 17_000;
    expect(() => parseRateCard(pool(), value)).not.toThrow();
  });
});
