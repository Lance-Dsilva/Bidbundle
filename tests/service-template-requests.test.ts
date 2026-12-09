import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/server/hoa", () => ({
  HoaWorkflowError: class extends Error { constructor(message: string, readonly status = 400) { super(message); } },
}));
import {
  cadenceLabel, managerServiceTemplates, rateCardBidTerms, rateCardSummary, requestTemplate, serviceTemplateRequestsEnabled, templateHash, templateRequestFields,
} from "@/lib/server/service-template-requests";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { snapshotDisplay } from "@/lib/service-templates/display";

const pool = getServiceTemplate("pool_care")!;
const optional = { category: "pool_care", kind: "optional_group" };
const card = {
  serviceKey: "pool_care",
  tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 },
  adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } },
};
afterEach(() => vi.unstubAllEnvs());

describe("service-template requests (#122)", () => {
  it("stay off unless the flag is on", () => {
    expect(serviceTemplateRequestsEnabled({})).toBe(false);
    expect(serviceTemplateRequestsEnabled({ SERVICE_TEMPLATE_REQUESTS: "1" })).toBe(true);
    expect(() => templateRequestFields("pool_care", optional)).toThrow(expect.objectContaining({ status: 404 }));
  });

  it("store the catalog template, never browser-supplied terms", () => {
    vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1");
    const fields = templateRequestFields("pool_care", optional);
    expect(fields).toEqual({ serviceTemplateKey: "pool_care", serviceTemplateSnapshot: pool, serviceTemplateHash: templateHash(pool) });
    expect(fields.serviceTemplateHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it.each([
    ["an unknown service", "teleport", optional],
    ["a compulsory request", "pool_care", { ...optional, kind: "compulsory_recurring" }],
    ["another category", "pool_care", { ...optional, category: "lawn" }],
    ["a v1 pool template as well", "pool_care", { ...optional, poolTemplate: { version: 1 } }],
  ])("refuse %s", (_name, key, input) => {
    vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1");
    expect(() => templateRequestFields(key, input)).toThrow(expect.objectContaining({ status: 400 }));
  });

  it("hash the same content the same way whatever the key order", () => {
    const reverse = (value: unknown): unknown => Array.isArray(value) ? value.map(reverse)
      : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, reverse(v)])) : value;
    const reordered = reverse(pool) as typeof pool;
    expect(Object.keys(reordered)[0]).not.toBe(Object.keys(pool)[0]);
    expect(templateHash(reordered)).toBe(templateHash(pool));
    expect(templateHash({ ...pool, displayName: "Pool care" })).not.toBe(templateHash(pool));
  });

  it("pause every existing template request when the flag is turned off", () => {
    const stored = { serviceTemplateKey: "pool_care", serviceTemplateSnapshot: structuredClone(pool), serviceTemplateHash: templateHash(pool) };
    expect(() => requestTemplate(stored)).toThrow(expect.objectContaining({ status: 409 }));
    expect(requestTemplate({ serviceTemplateKey: null, serviceTemplateSnapshot: null, serviceTemplateHash: null })).toBeNull();
  });

  it("read back the stored template, and refuse a snapshot that was altered", () => {
    vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1");
    const stored = { serviceTemplateKey: "pool_care", serviceTemplateSnapshot: structuredClone(pool), serviceTemplateHash: templateHash(pool) };
    expect(requestTemplate(stored)).toEqual(pool);
    expect(requestTemplate({ serviceTemplateKey: null, serviceTemplateSnapshot: null, serviceTemplateHash: null })).toBeNull();
    const altered = { ...stored, serviceTemplateSnapshot: { ...structuredClone(pool), scope: ["Skim only"] } };
    expect(() => requestTemplate(altered)).toThrow(expect.objectContaining({ status: 409 }));
  });
});

describe("rateCardBidTerms", () => {
  it("prices the bid at the 3–5 home tier and quotes the template's own scope", () => {
    expect(rateCardBidTerms(pool, card)).toEqual({
      rateCard: card,
      amountCents: 17_000,
      perHomeCents: 17_000,
      scope: pool.scope.join("; "),
      exclusions: pool.notIncluded.join("; "),
      cadenceLabel: "Weekly, year-round",
    });
  });

  it.each([
    ["rising prices", { ...card, tierCents: { ...card.tierCents, "10_19": 16_000 } }],
    ["a missing option price", { ...card, adjustmentCents: { pool_size: { large: 2_500 } } }],
    ["another service", { ...card, serviceKey: "lawn_mowing" }],
    ["fractional cents", { ...card, tierCents: { ...card.tierCents, "3_5": 170.5 } }],
  ])("refuse %s with a 400", (_name, input) => {
    expect(() => rateCardBidTerms(pool, input)).toThrow(expect.objectContaining({ status: 400 }));
  });
});

describe("cadenceLabel", () => {
  it("describes seasonal services, including ones that wrap the new year", () => {
    expect(cadenceLabel({ ...pool, frequency: { cadence: "monthly", season: { startMonth: 3, endMonth: 10 } } })).toBe("Monthly, March to October");
    expect(cadenceLabel({ ...pool, frequency: { cadence: "every_2_weeks", season: { startMonth: 11, endMonth: 2 } } })).toBe("Every 2 weeks, November to February");
  });
});

describe("rateCardSummary", () => {
  it("labels every tier and option from the request's template", () => {
    expect(rateCardSummary(pool, card)).toEqual({
      priceUnit: "per_home_per_month",
      tiers: [
        { label: "3–5 homes", cents: 17_000 }, { label: "6–9 homes", cents: 15_500 },
        { label: "10–19 homes", cents: 13_500 }, { label: "20+ homes", cents: 11_500 },
      ],
      options: [{ label: "Pool size: Large", cents: 2_500 }, { label: "Attached spa: Yes", cents: 1_500 }],
    });
  });
});

describe("display data", () => {
  it("offers managers the standard services only while the flag is on", () => {
    expect(managerServiceTemplates({})).toEqual([]);
    expect(managerServiceTemplates({ SERVICE_TEMPLATE_REQUESTS: "1" })).toEqual([
      expect.objectContaining({ serviceKey: "pool_care", category: "pool_care", displayName: "Weekly pool care" }),
      // #128: the gardener launches with pool care; each home picks its frequency.
      expect.objectContaining({ serviceKey: "gardener", category: "lawn", displayName: "Gardener", cadenceLabel: "Each home chooses: monthly, every 2 weeks (biweekly) or weekly, year-round" }),
      // #128: pests and mosquitoes are one service; each home picks how often.
      expect.objectContaining({ serviceKey: "pest_control", category: "pest_control", displayName: "Pest & mosquito control", cadenceLabel: "Each home chooses: every 3 months, every 2 months or monthly, year-round" }),
    ]);
  });

  it("shows nothing for a stored snapshot that does not parse, rather than guessing", () => {
    expect(snapshotDisplay({ ...structuredClone(pool), priceQuestions: [] })).toBeNull();
    expect(snapshotDisplay(null)).toBeNull();
    expect(snapshotDisplay(structuredClone(pool))).toMatchObject({ serviceKey: "pool_care", options: [
      { questionKey: "pool_size", answerKey: "large", label: "Pool size: Large" },
      { questionKey: "spa", answerKey: "yes", label: "Attached spa: Yes" },
    ] });
  });
});

describe("requestTradeCategories (#128)", () => {
  it("lets lawn care and landscaping providers see a gardener request, and only pool providers see pool care", async () => {
    const { requestTradeCategories } = await import("@/lib/server/service-template-requests");
    expect(requestTradeCategories({ category: "lawn", serviceTemplateKey: "gardener" })).toEqual(["lawn", "landscaping"]);
    expect(requestTradeCategories({ category: "pool_care", serviceTemplateKey: "pool_care" })).toEqual(["pool_care"]);
    expect(requestTradeCategories({ category: "cleaning", serviceTemplateKey: null })).toEqual(["cleaning"]);
    // The request's frozen template decides, not today's catalog.
    expect(requestTradeCategories({ category: "lawn", serviceTemplateKey: "gardener", serviceTemplateSnapshot: { alsoMatches: [] } })).toEqual(["lawn"]);
    expect(requestTradeCategories({ category: "lawn", serviceTemplateKey: "gardener", serviceTemplateSnapshot: { alsoMatches: ["landscaping", "not a trade"] } })).toEqual(["lawn", "landscaping"]);
  });
});
