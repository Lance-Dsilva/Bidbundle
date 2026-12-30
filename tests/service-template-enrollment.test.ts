import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  request: vi.fn(), count: vi.fn(), mine: vi.fn(), create: vi.fn(), update: vi.fn(), lock: vi.fn(), resident: vi.fn(),
  details: vi.fn(), saveDetail: vi.fn(), fees: vi.fn(), residency: vi.fn(), covered: vi.fn(),
}));
vi.mock("@/lib/server/hoa", () => ({
  HoaWorkflowError: class extends Error { constructor(message: string, readonly status = 400) { super(message); } },
  requireActiveResident: m.resident,
}));
// Real fee settings by default; a test can make successive reads differ.
vi.mock("@/lib/server/fee-config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/fee-config")>();
  return { ...actual, readFeeConfig: (...args: Parameters<typeof actual.readFeeConfig>) => m.fees(...args) ?? actual.readFeeConfig(...args) };
});
vi.mock("@/lib/server/db", () => {
  const tx = {
    $queryRaw: m.lock,
    hoaServiceRequest: { findUnique: m.request },
    serviceTemplateEnrollment: { count: m.count, findFirst: m.mine, create: m.create, update: m.update },
    communityUnitHomeDetail: { findMany: m.details },
    serviceAgreement: { findUnique: m.covered },
    homeResidency: { findFirst: m.residency },
    serviceReplacement: { findUnique: async () => null },
    $executeRaw: m.saveDetail,
  };
  return { db: { ...tx, $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) } };
});

import { cancelServiceEnrollment, getServiceEnrollment, joinServiceEnrollment } from "@/lib/server/service-template-enrollment";
import { approvedProviderVerification } from "./fixtures/provider-verification";
import { RESIDENT_TERMS_VERSION } from "@/content/legal/resident-terms";
import { templateHash } from "@/lib/server/service-template-requests";
import { SERVICE_TEMPLATES, getServiceTemplate } from "@/lib/service-templates/catalog";
import { residentQuote } from "@/lib/service-templates/resident-quote";

const pool = structuredClone(getServiceTemplate("pool_care")!);
const card = { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } };
const hash = templateHash(pool);
const awarded = () => ({
  id: "request-1", communityId: "hoa-1", status: "awarded", serviceTemplateKey: "pool_care", serviceTemplateSnapshot: pool, serviceTemplateHash: hash,
  agreement: { id: "agreement-1", status: "active", provider: { fullName: "Pat", providerProfile: { companyName: "Sparkle Pools", licenseNumber: "123", licenseState: "CA" } }, rateCard: { rateCard: card, templateHash: hash } },
});
const provider = (change: object = {}) => ({ community: { type: "hoa", hoaProfile: { minimumInsuranceCoverageCents: 100_000_000, requiresAdditionalInsured: true } }, provider: { providerProfile: { accountStatus: "active", ...approvedProviderVerification(), ...change } } });
const accept = { acceptedTermsVersion: RESIDENT_TERMS_VERSION, acceptedSeller: "Sparkle Pools" };
const large = { pool_size: "large", spa: "no" };

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1");
  m.request.mockResolvedValue(awarded());
  m.resident.mockResolvedValue({ id: "membership-1", unitId: "unit-1", unit: { id: "unit-1", label: "Home 1" } });
  m.lock.mockResolvedValue([]);
  m.count.mockResolvedValue(3);
  m.mine.mockResolvedValue(null);
  m.create.mockImplementation(async ({ data }) => data);
  m.details.mockResolvedValue([]);
  m.residency.mockResolvedValue({ residency: "rent" });
  m.covered.mockResolvedValue(provider());
});

describe("standard service enrollment (#122 part 2)", () => {
  it("does not join a home until the resident says whether they own or rent it (#144)", async () => {
    m.residency.mockResolvedValue(null);
    await expect(joinServiceEnrollment("resident-1", "request-1", { answers: { pool_size: "standard", spa: "no" }, expectedTotalCents: 18_700, ...accept })).rejects.toMatchObject({ status: 409 });
    expect(m.create).not.toHaveBeenCalled();
  });

  it("names the provider as the seller and records what the resident accepted (#146)", async () => {
    expect(await getServiceEnrollment("resident-1", "request-1")).toMatchObject({ seller: { name: "Sparkle Pools", license: "license 123 (CA)" }, termsVersion: RESIDENT_TERMS_VERSION });
    const input = { answers: { pool_size: "standard", spa: "no" }, expectedTotalCents: 18_700 };
    await expect(joinServiceEnrollment("resident-1", "request-1", { ...input, ...accept, acceptedSeller: "Another Provider" })).rejects.toMatchObject({ status: 409 });
    await expect(joinServiceEnrollment("resident-1", "request-1", { ...input, ...accept, acceptedTermsVersion: "old" })).rejects.toMatchObject({ status: 409 });
    expect(m.create).not.toHaveBeenCalled();
    await joinServiceEnrollment("resident-1", "request-1", { ...input, ...accept });
    expect(m.create.mock.calls[0][0].data).toMatchObject({ sellerName: "Sparkle Pools", termsVersion: RESIDENT_TERMS_VERSION, termsAcceptedAt: expect.any(Date) });
  });

  it("does not join a home while the provider's insurance has lapsed, and says nothing about the documents (#146)", async () => {
    m.covered.mockResolvedValue(provider({ insuranceExpiresAt: new Date("2020-01-01") }));
    await expect(joinServiceEnrollment("resident-1", "request-1", { answers: { pool_size: "standard", spa: "no" }, expectedTotalCents: 18_700, ...accept })).rejects.toMatchObject({ status: 409, message: expect.stringContaining("on hold") });
    expect(m.create).not.toHaveBeenCalled();
  });

  it("prices a home that has not joined as one more home, from the cheapest answers", async () => {
    const view = await getServiceEnrollment("resident-1", "request-1");
    expect(view).toMatchObject({ joined: false, joinedByYou: false, homesJoined: 3, answers: null, quotedAnswers: { pool_size: "standard", spa: "no" },
      quote: { homeCount: 4, tierLabel: "3–5 homes", providerCents: 17_000, feeCents: 1_700, totalCents: 18_700 } });
    expect(view.questions.map((q) => q.key)).toEqual(["pool_size", "spa"]);
  });

  it("prices the resident's own answers, with the fee on top", async () => {
    m.count.mockResolvedValue(5);
    const priced = await getServiceEnrollment("resident-1", "request-1", large);
    expect(priced.quotedAnswers).toEqual(large);
    expect(priced.quote).toMatchObject({ homeCount: 6, tierLabel: "6–9 homes", providerCents: 18_000, feeCents: 1_800, totalCents: 19_800 });
  });

  it("starts with the first home at the 3–5 home price", async () => {
    m.count.mockResolvedValue(0);
    expect((await getServiceEnrollment("resident-1", "request-1")).quote).toMatchObject({ homeCount: 1, tierLabel: "3–5 homes", totalCents: 18_700 });
  });

  it("refuses answers that are not the service's own", async () => {
    for (const answers of [{ pool_size: "olympic", spa: "no" }, { pool_size: "large" }, { ...large, heater: "yes" }]) {
      await expect(getServiceEnrollment("resident-1", "request-1", answers)).rejects.toMatchObject({ status: 400 });
    }
  });

  it("waits until a provider is chosen", async () => {
    m.request.mockResolvedValue({ ...awarded(), agreement: null });
    await expect(getServiceEnrollment("resident-1", "request-1")).rejects.toMatchObject({ status: 409 });
  });

  it("is paused while the flag is off", async () => {
    vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "0");
    await expect(getServiceEnrollment("resident-1", "request-1")).rejects.toMatchObject({ status: 409 });
  });

  it("answers a non-resident exactly as for a request that does not exist", async () => {
    const { HoaWorkflowError } = await import("@/lib/server/hoa");
    m.resident.mockRejectedValue(new HoaWorkflowError("Only active HOA residents can do this.", 403));
    const stranger = await getServiceEnrollment("stranger", "request-1").catch((error) => error);
    m.request.mockResolvedValue(null);
    const missing = await getServiceEnrollment("stranger", "no-such-request").catch((error) => error);
    expect([stranger.status, stranger.message]).toEqual([404, "Service not found."]);
    expect([missing.status, missing.message]).toEqual([stranger.status, stranger.message]);
  });

  it("checks residency before locking the service", async () => {
    const { HoaWorkflowError } = await import("@/lib/server/hoa");
    m.resident.mockRejectedValue(new HoaWorkflowError("Only active HOA residents can do this.", 403));
    await expect(joinServiceEnrollment("stranger", "request-1", { answers: large, expectedTotalCents: 21_450, ...accept })).rejects.toMatchObject({ status: 404 });
    await expect(cancelServiceEnrollment("stranger", "request-1")).rejects.toMatchObject({ status: 404 });
    expect(m.lock).not.toHaveBeenCalled();
  });

  it("refuses requests that are finished or cancelled, even with an agreement", async () => {
    for (const status of ["completed", "cancelled", "failed"]) {
      m.request.mockResolvedValue({ ...awarded(), status });
      await expect(getServiceEnrollment("resident-1", "request-1")).rejects.toMatchObject({ status: 409, message: "This service has ended." });
    }
  });

  it("tells a co-resident the home joined without letting them cancel", async () => {
    m.mine.mockResolvedValue({ id: "e1", joinedAt: new Date(), answers: large, payerUserId: "housemate" });
    expect(await getServiceEnrollment("resident-1", "request-1")).toMatchObject({ joined: true, joinedByYou: false });
  });

  it("joins the resident's home at the price they saw, under a lock", async () => {
    m.count.mockResolvedValueOnce(3).mockResolvedValueOnce(4);
    m.mine.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "e1", joinedAt: new Date("2026-12-08T10:00:00Z"), answers: large, payerUserId: "resident-1" });
    const view = await joinServiceEnrollment("resident-1", "request-1", { answers: large, expectedTotalCents: 21_450, ...accept });
    expect(m.lock).toHaveBeenCalled();
    expect(m.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      agreementId: "agreement-1", requestId: "request-1", communityId: "hoa-1", unitId: "unit-1", membershipId: "membership-1",
      payerUserId: "resident-1", answers: large, templateHash: hash,
    }) });
    expect(view).toMatchObject({ joined: true, joinedByYou: true, homesJoined: 4, answers: large, quote: { homeCount: 4 } });
  });

  it("asks the resident to review when the price changed before they joined", async () => {
    await expect(joinServiceEnrollment("resident-1", "request-1", { answers: large, expectedTotalCents: 99_999, ...accept })).rejects.toMatchObject({ status: 409 });
    expect(m.create).not.toHaveBeenCalled();
  });

  it("does not join a home twice", async () => {
    m.mine.mockResolvedValue({ id: "e1", joinedAt: new Date(), answers: large, payerUserId: "resident-1" });
    await expect(joinServiceEnrollment("resident-1", "request-1", { answers: large, expectedTotalCents: 21_450, ...accept })).rejects.toMatchObject({ status: 409 });
    expect(m.create).not.toHaveBeenCalled();
  });

  it("cancels any time, only by the resident who joined", async () => {
    m.mine.mockResolvedValueOnce({ id: "e1", joinedAt: new Date(), answers: large, payerUserId: "resident-1" }).mockResolvedValueOnce(null);
    const view = await cancelServiceEnrollment("resident-1", "request-1");
    expect(m.update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { status: "cancelled", cancelledAt: expect.any(Date) } });
    expect(view.joined).toBe(false);
    m.mine.mockResolvedValue({ id: "e1", joinedAt: new Date(), answers: large, payerUserId: "someone-else" });
    await expect(cancelServiceEnrollment("resident-1", "request-1")).rejects.toMatchObject({ status: 403 });
  });
});

describe("exact all-in quote from home details (#118)", () => {
  const saved = [{ detailKey: "pool_size", answerKey: "large" }, { detailKey: "spa", answerKey: "yes" }];

  it("prices a home from its saved details before the resident answers again", async () => {
    m.details.mockResolvedValue(saved);
    const view = await getServiceEnrollment("resident-1", "request-1");
    expect(view.savedHomeDetails).toEqual({ pool_size: "large", spa: "yes" });
    expect(view.quotedAnswers).toEqual({ pool_size: "large", spa: "yes" });
    expect(view.quote).toMatchObject({ homeCount: 4, providerCents: 21_000, feeCents: 2_100, totalCents: 23_100 });
    expect(view.questions.map((q) => q.kind)).toEqual(["home_detail", "home_detail"]);
  });

  it("says what each answer adds, all-in, for the answers priced, and each question's base answer", async () => {
    m.details.mockResolvedValue(saved);
    const view = await getServiceEnrollment("resident-1", "request-1");
    // 4 homes with a large pool and spa = 23,100; standard pool = 20,350; no spa = 21,450.
    expect(view.answerPrices).toEqual({
      pool_size: { standard: { addsCents: 0 }, large: { addsCents: 2_750 } },
      spa: { no: { addsCents: 0 }, yes: { addsCents: 1_650 } },
    });
    expect(view.baseAnswers).toEqual({ pool_size: "standard", spa: "no" });
  });

  it("shows the price at every group size for the same answers", async () => {
    m.details.mockResolvedValue(saved);
    expect((await getServiceEnrollment("resident-1", "request-1")).tiers.map((tier) => [tier.tierLabel, tier.totalCents]))
      .toEqual([["3–5 homes", 23_100], ["6–9 homes", 21_450], ["10–19 homes", 19_250], ["20+ homes", 17_050]]);
  });

  it("ignores saved answers the service does not offer, and prices the rest at base", async () => {
    m.details.mockResolvedValue([{ detailKey: "pool_size", answerKey: "olympic" }, { detailKey: "spa", answerKey: "yes" }, { detailKey: "lot_size", answerKey: "over_8000_sqft" }]);
    const view = await getServiceEnrollment("resident-1", "request-1");
    expect(view.savedHomeDetails).toEqual({ spa: "yes" });
    expect(view.quotedAnswers).toEqual({ pool_size: "standard", spa: "yes" });
  });

  it("never prefills a service detail, which is asked each time", async () => {
    const perService = structuredClone(pool);
    perService.priceQuestions[1] = { ...perService.priceQuestions[1], key: "filter_type", label: "Filter type", kind: "service_detail",
      answers: [{ key: "cartridge", label: "Cartridge", baseline: true }, { key: "sand", label: "Sand" }] };
    const h = templateHash(perService);
    const svcCard = { ...card, adjustmentCents: { pool_size: { large: 2_500 }, filter_type: { sand: 1_000 } } };
    m.request.mockResolvedValue({ ...awarded(), serviceTemplateSnapshot: perService, serviceTemplateHash: h, agreement: { id: "agreement-1", status: "active", provider: { fullName: "Pat", providerProfile: { companyName: "Sparkle Pools" } }, rateCard: { rateCard: svcCard, templateHash: h } } });
    m.details.mockResolvedValue([{ detailKey: "pool_size", answerKey: "large" }, { detailKey: "filter_type", answerKey: "sand" }]);
    const view = await getServiceEnrollment("resident-1", "request-1");
    expect(view.savedHomeDetails).toEqual({ pool_size: "large" });
    // The saved home detail is priced; the service detail stays at its base until answered.
    expect(view.quotedAnswers).toEqual({ pool_size: "large", filter_type: "cartridge" });
  });

  it("records the fee settings it quoted with and saves the home details to the home", async () => {
    vi.stubEnv("BUNDLEEN_FEE_BPS", "800");
    vi.stubEnv("BUNDLEEN_FEE_MIN_CENTS", "300");
    // 4th home, large pool, no spa: 17,000 + 2,500 = 19,500 + 8% fee (1,560) = 21,060
    await joinServiceEnrollment("resident-1", "request-1", { answers: large, expectedTotalCents: 21_060, ...accept });
    expect(m.create).toHaveBeenCalledWith({ data: expect.objectContaining({ feeBps: 800, feeMinCents: 300, answers: large }) });
    // One native upsert per detail, in key order: (unitId, detailKey, answerKey, updatedByUserId).
    expect(m.saveDetail.mock.calls.map(([sql, ...values]) => [sql.join("?").includes("ON CONFLICT (\"unitId\", \"detailKey\") DO UPDATE"), ...values])).toEqual([
      [true, "unit-1", "pool_size", "large", "resident-1"],
      [true, "unit-1", "spa", "no", "resident-1"],
    ]);
  });

  it("saves nothing when the price changed", async () => {
    await expect(joinServiceEnrollment("resident-1", "request-1", { answers: large, expectedTotalCents: 1, ...accept })).rejects.toMatchObject({ status: 409 });
    expect(m.saveDetail).not.toHaveBeenCalled();
  });

  it("prices a joined home with the fee settings its sign-up recorded, not today's", async () => {
    vi.stubEnv("BUNDLEEN_FEE_BPS", "1500");
    m.mine.mockResolvedValue({ id: "e1", joinedAt: new Date(), answers: large, payerUserId: "resident-1", feeBps: 1000, feeMinCents: 200 });
    const view = await getServiceEnrollment("resident-1", "request-1");
    // 3 homes, large pool: 19,500 + 10% (not 15%)
    expect(view.quote).toMatchObject({ providerCents: 19_500, feeCents: 1_950, totalCents: 21_450 });
    expect(view.quote.lines.slice(-2)).toEqual([{ kind: "fee", label: "Bundleen fee", cents: 1_950 }, { kind: "tax", label: "Sales tax", cents: 0 }]);
    expect(view.tiers.map((tier) => tier.feeCents)).toEqual([1_950, 1_800, 1_600, 1_400]);
  });

  it("uses one fee reading for the price check and the record, so the record always reproduces the price", async () => {
    // If the settings were read twice, the record would carry 20% while the price checked used 10%.
    m.fees.mockReturnValueOnce({ feeBps: 1000, feeMinCents: 200 }).mockReturnValue({ feeBps: 2000, feeMinCents: 500 });
    await joinServiceEnrollment("resident-1", "request-1", { answers: large, expectedTotalCents: 21_450, ...accept });
    expect(m.create.mock.calls[0][0].data).toMatchObject({ feeBps: 1000, feeMinCents: 200 });
  });

  it.each(SERVICE_TEMPLATES.map((template) => [template.serviceKey, template] as const))("%s: the recorded sign-up reproduces the quoted total", async (_key, template) => {
    const service = structuredClone(template);
    const h = templateHash(service);
    const rate = {
      serviceKey: service.serviceKey,
      tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 },
      adjustmentCents: Object.fromEntries(service.priceQuestions.map((q) => [q.key, Object.fromEntries(q.answers.filter((a) => !a.baseline).map((a, i) => [a.key, 1_000 * (i + 1)]))])),
    };
    m.request.mockResolvedValue({ ...awarded(), serviceTemplateKey: service.serviceKey, serviceTemplateSnapshot: service, serviceTemplateHash: h, agreement: { id: "agreement-1", status: "active", provider: { fullName: "Pat", providerProfile: { companyName: "Sparkle Pools" } }, rateCard: { rateCard: rate, templateHash: h } } });
    vi.stubEnv("BUNDLEEN_FEE_BPS", "900");
    vi.stubEnv("BUNDLEEN_FEE_MIN_CENTS", "250");
    // Every question at its most expensive answer.
    const answers = Object.fromEntries(service.priceQuestions.map((q) => [q.key, q.answers[q.answers.length - 1].key]));
    const quoted = (await getServiceEnrollment("resident-1", "request-1", answers)).quote;
    await joinServiceEnrollment("resident-1", "request-1", { answers, expectedTotalCents: quoted.totalCents, ...accept });
    const record = m.create.mock.calls[0][0].data;
    expect(residentQuote(service, rate, quoted.homeCount, record.answers, { feeBps: record.feeBps, feeMinCents: record.feeMinCents })).toEqual(quoted);
  });
});
