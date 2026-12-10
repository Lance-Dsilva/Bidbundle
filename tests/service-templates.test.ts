import { describe, expect, it } from "vitest";
import { SERVICE_CATEGORIES } from "@/lib/service-categories";
import { HOME_DETAILS, NEIGHBOR_TIERS, parseRateCard, serviceTemplateSchema } from "@/lib/service-templates/schema";
import { SERVICE_TEMPLATES, getServiceTemplate } from "@/lib/service-templates/catalog";

const pool = () => structuredClone(getServiceTemplate("pool_care")!);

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
    const template = getServiceTemplate("pool_care");
    expect(template).toMatchObject({
      version: 1, serviceKey: "pool_care", displayName: "Weekly pool care", category: "pool_care",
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

  it("cannot be changed by a caller", () => {
    const template = getServiceTemplate("pool_care")!;
    expect(() => (template.scope as string[]).push("Free pizza")).toThrow(TypeError);
    expect(getServiceTemplate("pool_care")!.scope).not.toContain("Free pizza");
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
    ["a one-month season", (t: ReturnType<typeof pool>) => { t.frequency = { cadence: "monthly", season: { startMonth: 4, endMonth: 4 } }; }],
    ["a home detail asked differently from the shared list", (t: ReturnType<typeof pool>) => { t.priceQuestions[0].answers[1] = { ...t.priceQuestions[0].answers[1], key: "big" }; }],
    ["a home detail answer shown under a different name", (t: ReturnType<typeof pool>) => { t.priceQuestions[0].answers[1] = { ...t.priceQuestions[0].answers[1], label: "Big" }; }],
    ["an unknown home detail", (t: ReturnType<typeof pool>) => { t.priceQuestions[1] = { ...t.priceQuestions[1], key: "garage" }; }],
  ])("rejects %s", (_name, mutate) => {
    const template = pool();
    mutate(template);
    expect(serviceTemplateSchema.safeParse(template).success).toBe(false);
  });

  it("accepts a season that wraps the new year", () => {
    const template = pool();
    template.frequency = { cadence: "monthly", season: { startMonth: 11, endMonth: 2 } };
    expect(serviceTemplateSchema.safeParse(template).success).toBe(true);
  });

  it("lets a service detail use its own key", () => {
    const template = pool();
    template.priceQuestions[1] = { ...template.priceQuestions[1], key: "heater_check", label: "Heater check", kind: "service_detail" };
    expect(serviceTemplateSchema.safeParse(template).success).toBe(true);
  });

  it("asks every home detail the same way in every template", () => {
    for (const template of SERVICE_TEMPLATES) for (const question of template.priceQuestions) {
      if (question.kind !== "home_detail") continue;
      const shared = HOME_DETAILS[question.key as keyof typeof HOME_DETAILS];
      expect(question.label).toBe(shared.label);
      expect(question.answers.map((a) => [a.key, a.label])).toEqual(shared.answers.map((pair) => [...pair]));
    }
  });

  it("accepts a seasonal service", () => {
    const template = pool();
    template.frequency = { cadence: "every_2_weeks", season: { startMonth: 3, endMonth: 10 } };
    expect(serviceTemplateSchema.safeParse(template).success).toBe(true);
  });
});

describe("parseRateCard", () => {
  const card = () => ({
    serviceKey: "pool_care",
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

describe("gardener template (#128, owner decisions 2026-12-08)", () => {
  const gardener = () => structuredClone(getServiceTemplate("gardener")!);

  it("is a first-wave service priced per visit, for lawn care and landscaping providers, with the owner's scope", () => {
    expect(gardener()).toMatchObject({
      serviceKey: "gardener", displayName: "Gardener", category: "lawn", alsoMatches: ["landscaping"],
      frequency: { cadence: "resident_choice", season: "year_round" }, priceUnit: "per_home_per_visit",
    });
    expect(gardener().scope).toEqual([
      "Mow and edge the lawn",
      "Trim bushes and hedges, up to the number you choose",
      "Weed the beds you choose",
      "Blow paths, driveway and patio",
      "Haul away the green waste from each visit, at no extra charge",
    ]);
    expect(gardener().providerRequirements).toEqual(["Business license", "General liability insurance"]);
  });

  it("lets the homeowner choose weekly, every 2 weeks or monthly (least frequent first)", () => {
    const frequency = gardener().priceQuestions[0];
    expect(frequency).toMatchObject({ key: "frequency", kind: "service_detail" });
    expect(frequency.answers.map((a) => [a.key, a.label, Boolean(a.baseline)])).toEqual([
      ["monthly", "Monthly", true], ["every_2_weeks", "Every 2 weeks (biweekly)", false], ["weekly", "Weekly", false],
    ]);
  });

  it("asks about the yard with countable answers saved to the home", () => {
    const questions = gardener().priceQuestions.slice(1);
    expect(questions.map((q) => [q.key, q.kind, q.answers.map((a) => a.label)])).toEqual([
      ["lawn_size", "home_detail", ["No lawn", "Small (under 1,500 sq ft)", "Medium (1,500 to 4,000 sq ft)", "Large (over 4,000 sq ft)"]],
      ["shrubs", "home_detail", ["None", "1 to 5", "6 to 10", "11 to 20", "21 or more"]],
      ["weed_beds", "home_detail", ["None", "Front beds", "Back beds", "Front and back beds"]],
    ]);
    for (const question of questions) expect(question.answers[0].baseline).toBe(true);
  });

  it("states what is not included, so nothing is charged later as extra", () => {
    expect(gardener().notIncluded).toEqual(expect.arrayContaining(["Trees and hedges over 12 ft", "Irrigation repair", "One-time cleanup of an overgrown yard"]));
  });
});

describe("resident-chosen frequency", () => {
  const chosen = () => structuredClone(getServiceTemplate("gardener")!);

  it("needs a frequency question when the resident chooses", () => {
    const template = chosen();
    template.priceQuestions = template.priceQuestions.slice(1);
    expect(serviceTemplateSchema.safeParse(template).success).toBe(false);
  });

  it("only offers real cadences, with the least frequent as the base price", () => {
    const unknown = chosen();
    unknown.priceQuestions[0].answers[1].key = "daily";
    expect(serviceTemplateSchema.safeParse(unknown).success).toBe(false);
    const wrongBase = chosen();
    wrongBase.priceQuestions[0].answers = wrongBase.priceQuestions[0].answers.map((a) => ({ ...a, baseline: a.key === "weekly" ? true : undefined }));
    expect(serviceTemplateSchema.safeParse(JSON.parse(JSON.stringify(wrongBase))).success).toBe(false);
  });

  it("must not be a home detail, and a fixed-cadence template must not ask it", () => {
    const asHome = chosen();
    asHome.priceQuestions[0] = { ...asHome.priceQuestions[0], kind: "home_detail" };
    expect(serviceTemplateSchema.safeParse(asHome).success).toBe(false);
    const fixed = pool();
    fixed.priceQuestions = [...fixed.priceQuestions, structuredClone(chosen().priceQuestions[0])];
    expect(serviceTemplateSchema.safeParse(fixed).success).toBe(false);
  });
});

describe("per-visit pricing with a resident-chosen frequency (owner decision 2026-12-08)", () => {
  const gardener = () => structuredClone(getServiceTemplate("gardener")!);

  it("must be priced per visit", () => {
    expect(serviceTemplateSchema.safeParse({ ...gardener(), priceUnit: "per_home_per_month" }).success).toBe(false);
  });

  it("uses each cadence's shared label, least frequent first", () => {
    const relabelled = gardener();
    relabelled.priceQuestions[0].answers[0].label = "Weekly";
    expect(serviceTemplateSchema.safeParse(relabelled).success).toBe(false);
    const reordered = gardener();
    reordered.priceQuestions[0].answers = [reordered.priceQuestions[0].answers[0], reordered.priceQuestions[0].answers[2], reordered.priceQuestions[0].answers[1]];
    expect(serviceTemplateSchema.safeParse(reordered).success).toBe(false);
  });

  it("puts no price on the frequency: providers price a visit, and the frequency sets how many", () => {
    const base = { serviceKey: "gardener", tierCents: { "3_5": 6_000, "6_9": 5_500, "10_19": 5_000, "20_plus": 4_500 } };
    const yard = { lawn_size: { small: 500, medium: 1_000, large: 2_000 }, shrubs: { up_to_5: 500, from_6_to_10: 1_000, from_11_to_20: 2_000, over_20: 3_000 }, weed_beds: { front: 800, back: 800, front_and_back: 1_500 } };
    expect(parseRateCard(gardener(), { ...base, adjustmentCents: yard }).adjustmentCents).toEqual(yard);
    expect(() => parseRateCard(gardener(), { ...base, adjustmentCents: { ...yard, frequency: { weekly: 100, every_2_weeks: 50 } } })).toThrow();
  });

  it("lets a service also reach other provider trades, never its own twice", () => {
    expect(serviceTemplateSchema.safeParse({ ...gardener(), alsoMatches: ["lawn"] }).success).toBe(false);
    expect(serviceTemplateSchema.safeParse({ ...gardener(), alsoMatches: ["landscaping", "landscaping"] }).success).toBe(false);
  });
});

it("lists every question's base answer first, so 'over the first choice' holds (#118)", () => {
  const template = structuredClone(getServiceTemplate("pool_care")!);
  template.priceQuestions[0].answers.reverse();
  expect(serviceTemplateSchema.safeParse(template).success).toBe(false);
});

describe("pest & mosquito control template (#128, owner decisions 2026-12-08)", () => {
  const pest = () => structuredClone(getServiceTemplate("pest_control")!);

  it("is one service for pests and mosquitoes, priced per visit, for pest control providers", () => {
    expect(pest()).toMatchObject({
      serviceKey: "pest_control", displayName: "Pest & mosquito control", category: "pest_control",
      frequency: { cadence: "resident_choice", season: "year_round" }, priceUnit: "per_home_per_visit",
    });
    expect(pest().providerRequirements).toEqual([
      "California Structural Pest Control Board company registration (Branch 2, General Pest)", "Business license", "General liability insurance",
    ]);
  });

  it("lets the homeowner choose every 3 months, every 2 months or monthly", () => {
    const frequency = pest().priceQuestions[0];
    expect(frequency).toMatchObject({ key: "frequency", kind: "service_detail" });
    expect(frequency.answers.map((a) => [a.key, a.label])).toEqual([["quarterly", "Every 3 months"], ["every_2_months", "Every 2 months"], ["monthly", "Monthly"]]);
  });

  it("prices by home size, saved to the home, and offers mosquito treatment as an add-on", () => {
    expect(pest().priceQuestions.slice(1).map((q) => [q.key, q.kind, q.label, q.answers.map((a) => a.label)])).toEqual([
      ["home_size", "home_detail", "Home size", ["Under 3,000 sq ft", "3,000 sq ft or more"]],
      ["mosquito", "service_detail", "Add mosquito treatment for the yard", ["No", "Yes"]],
    ]);
  });

  it("includes free return visits and says what is not covered", () => {
    expect(pest().scope).toContain("Free return visit between scheduled visits if covered household pests come back (not mosquitoes)");
    expect(pest().scope).toContain("Treat inside when you ask and someone is home to let the provider in");
    expect(pest().notIncluded).toEqual(expect.arrayContaining(["Termites", "Bed bugs", "Rats and mice", "Fumigation"]));
  });
});

it("asks for proof photos of outside areas only, since HOA staff can see visit photos (#128)", () => {
  for (const template of SERVICE_TEMPLATES) {
    for (const proof of template.proofPerVisit.filter((line) => /photo/i.test(line))) {
      if (template.serviceKey === "pest_control") expect(proof).toMatch(/outside the home/);
      expect(proof).not.toMatch(/\binside\b|interior/i);
    }
  }
});
