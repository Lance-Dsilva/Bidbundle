import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** #117: instant prices by address. */

const m = vi.hoisted(() => ({ units: vi.fn(), community: vi.fn(), requests: vi.fn(), counts: vi.fn() }));
vi.mock("@/lib/server/db", () => ({
  db: {
    serviceCatalogStatus: { findMany: async () => [] },
    communityUnit: { findMany: m.units },
    community: { findFirst: m.community },
    hoaServiceRequest: { findMany: m.requests },
    serviceTemplateEnrollment: { groupBy: m.counts },
  },
}));

import { instantPriceLookupSchema } from "@/lib/instant-prices";
import { instantPricesForAddress } from "@/lib/server/instant-prices";
import { templateHash } from "@/lib/server/service-template-requests";
import { getServiceTemplate } from "@/lib/service-templates/catalog";

const pool = structuredClone(getServiceTemplate("pool_care")!);
const card = { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } };
const poolRequest = (overrides: Record<string, unknown> = {}) => ({
  serviceTemplateKey: "pool_care", serviceTemplateSnapshot: pool, serviceTemplateHash: templateHash(pool),
  agreement: { id: "agreement-1", rateCard: { rateCard: card } }, ...overrides,
});
const lookup = { addressLine1: "12 Oak Street", unit: null, postalCode: "92618" };

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1");
  m.units.mockResolvedValue([{ communityId: "hoa-1", addressLine1: "12 Oak St", label: "12 Oak St" }, { communityId: "hoa-1", addressLine1: "14 Oak St", label: "14 Oak St" }]);
  m.community.mockResolvedValue({ id: "hoa-1", name: "Oak HOA" });
  m.requests.mockResolvedValue([poolRequest()]);
  m.counts.mockResolvedValue([{ agreementId: "agreement-1", _count: { _all: 4 } }]);
});

describe("validation", () => {
  it("takes a street address, an optional unit and a ZIP code, nothing else", () => {
    expect(instantPriceLookupSchema.parse({ addressLine1: " 12  Oak St ", unit: "", postalCode: "92618-1234" })).toEqual({ addressLine1: "12 Oak St", unit: null, postalCode: "92618-1234" });
    expect(instantPriceLookupSchema.safeParse({ ...lookup, postalCode: "926" }).success).toBe(false);
    expect(instantPriceLookupSchema.safeParse({ ...lookup, communityId: "hoa-2" }).success).toBe(false);
  });
});

describe("instantPricesForAddress", () => {
  it("matches the address despite formatting and prices every tier from the awarded rate card, fee on top", async () => {
    const result = await instantPricesForAddress(lookup);
    expect(m.units.mock.calls[0][0].where.postalCode).toEqual({ startsWith: "92618" });
    expect(result.status).toBe("matched");
    if (result.status !== "matched") return;
    expect(result.communityName).toBe("Oak HOA");
    const priced = result.services.find((service) => service.serviceKey === "pool_care");
    // 4 joined: a new home makes 5, still the 3–5 price. 6 homes lower it.
    expect(priced).toMatchObject({
      status: "priced", name: "Pool care", priceUnit: "per_home_per_month", fromCents: 18_700, homesJoined: 4,
      homesToNextTier: 2, nextTierCents: 17_050, basePriceFor: ["Pool size: Standard", "Attached spa: No"],
    });
    expect(priced?.status === "priced" && priced.tiers.map((tier) => [tier.label, tier.totalCents])).toEqual([
      ["3–5 homes", 18_700], ["6–9 homes", 17_050], ["10–19 homes", 14_850], ["20+ homes", 12_650],
    ]);
  });

  it("lists every catalog service; ones without a provider are coming soon, with interest only for coming-soon services", async () => {
    const result = await instantPricesForAddress(lookup);
    if (result.status !== "matched") throw new Error("expected a match");
    expect(result.services.map((service) => service.serviceKey)).toEqual(["pool_care", "gardener", "pest_control", "solar_cleaning", "hedge_trimming", "pet_waste", "house_cleaning"]);
    expect(result.services.find((service) => service.serviceKey === "gardener")).toEqual({ status: "coming_soon", serviceKey: "gardener", name: "Gardener", takesInterest: false });
    expect(result.services.find((service) => service.serviceKey === "solar_cleaning")).toMatchObject({ status: "coming_soon", takesInterest: true });
  });

  it("shows no lower price at the lowest tier", async () => {
    m.counts.mockResolvedValue([{ agreementId: "agreement-1", _count: { _all: 25 } }]);
    const result = await instantPricesForAddress(lookup);
    if (result.status !== "matched") throw new Error("expected a match");
    expect(result.services[0]).toMatchObject({ fromCents: 12_650, homesToNextTier: null, nextTierCents: null });
  });

  it("only reads requests with an active agreement and a frozen rate card in the matched community", async () => {
    await instantPricesForAddress(lookup);
    expect(m.requests.mock.calls[0][0].where).toMatchObject({
      communityId: "hoa-1", status: { in: ["awarded", "scheduled", "in_progress"] }, agreement: { status: "active", rateCard: { isNot: null } },
    });
  });

  it.each([
    ["the template flag is off", () => vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "0")],
    ["the stored template no longer matches its hash", () => m.requests.mockResolvedValue([poolRequest({ serviceTemplateHash: "tampered" })])],
    ["the rate card is incomplete", () => m.requests.mockResolvedValue([poolRequest({ agreement: { id: "agreement-1", rateCard: { rateCard: { ...card, tierCents: { "3_5": 17_000 } } } } })])],
  ])("shows coming soon rather than a guessed price when %s", async (_label, arrange) => {
    arrange();
    const result = await instantPricesForAddress(lookup);
    if (result.status !== "matched") throw new Error("expected a match");
    expect(result.services[0]).toMatchObject({ serviceKey: "pool_care", status: "coming_soon" });
  });

  it("needs the unit when the address list has one", async () => {
    m.units.mockResolvedValue([{ communityId: "hoa-1", addressLine1: "12 Oak St", label: "12 Oak St, Apt 4" }]);
    expect(await instantPricesForAddress(lookup)).toEqual({ status: "outside" });
    expect((await instantPricesForAddress({ ...lookup, unit: "#4" })).status).toBe("matched");
  });

  it.each([
    ["no address list holds it", [{ communityId: "hoa-1", addressLine1: "99 Elm St", label: "99 Elm St" }]],
    ["two communities list it", [{ communityId: "hoa-1", addressLine1: "12 Oak St", label: "12 Oak St" }, { communityId: "hoa-2", addressLine1: "12 Oak Street", label: "12 Oak Street" }]],
    ["the scan was truncated", Array.from({ length: 5_000 }, () => ({ communityId: "hoa-1", addressLine1: "12 Oak St", label: "12 Oak St" }))],
  ])("is outside when %s, and reads nothing else", async (_label, units) => {
    m.units.mockResolvedValue(units);
    expect(await instantPricesForAddress(lookup)).toEqual({ status: "outside" });
    expect(m.requests).not.toHaveBeenCalled();
  });
});
