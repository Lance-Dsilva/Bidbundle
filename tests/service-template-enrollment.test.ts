import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  request: vi.fn(), count: vi.fn(), mine: vi.fn(), create: vi.fn(), update: vi.fn(), lock: vi.fn(), resident: vi.fn(),
}));
vi.mock("@/lib/server/hoa", () => ({
  HoaWorkflowError: class extends Error { constructor(message: string, readonly status = 400) { super(message); } },
  requireActiveResident: m.resident,
}));
vi.mock("@/lib/server/db", () => {
  const tx = {
    $queryRaw: m.lock,
    hoaServiceRequest: { findUnique: m.request },
    serviceTemplateEnrollment: { count: m.count, findFirst: m.mine, create: m.create, update: m.update },
  };
  return { db: { ...tx, $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) } };
});

import { cancelServiceEnrollment, getServiceEnrollment, joinServiceEnrollment } from "@/lib/server/service-template-enrollment";
import { templateHash } from "@/lib/server/service-template-requests";
import { getServiceTemplate } from "@/lib/service-templates/catalog";

const pool = structuredClone(getServiceTemplate("pool_care")!);
const card = { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } };
const hash = templateHash(pool);
const awarded = () => ({
  id: "request-1", communityId: "hoa-1", status: "awarded", serviceTemplateKey: "pool_care", serviceTemplateSnapshot: pool, serviceTemplateHash: hash,
  agreement: { id: "agreement-1", status: "active", rateCard: { rateCard: card, templateHash: hash } },
});
const large = { pool_size: "large", spa: "no" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1");
  m.request.mockResolvedValue(awarded());
  m.resident.mockResolvedValue({ id: "membership-1", unitId: "unit-1", unit: { id: "unit-1", label: "Home 1" } });
  m.lock.mockResolvedValue([]);
  m.count.mockResolvedValue(3);
  m.mine.mockResolvedValue(null);
  m.create.mockImplementation(async ({ data }) => data);
});

describe("standard service enrollment (#122 part 2)", () => {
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
    await expect(joinServiceEnrollment("stranger", "request-1", { answers: large, expectedTotalCents: 21_450 })).rejects.toMatchObject({ status: 404 });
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
    const view = await joinServiceEnrollment("resident-1", "request-1", { answers: large, expectedTotalCents: 21_450 });
    expect(m.lock).toHaveBeenCalled();
    expect(m.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      agreementId: "agreement-1", requestId: "request-1", communityId: "hoa-1", unitId: "unit-1", membershipId: "membership-1",
      payerUserId: "resident-1", answers: large, templateHash: hash,
    }) });
    expect(view).toMatchObject({ joined: true, joinedByYou: true, homesJoined: 4, answers: large, quote: { homeCount: 4 } });
  });

  it("asks the resident to review when the price changed before they joined", async () => {
    await expect(joinServiceEnrollment("resident-1", "request-1", { answers: large, expectedTotalCents: 99_999 })).rejects.toMatchObject({ status: 409 });
    expect(m.create).not.toHaveBeenCalled();
  });

  it("does not join a home twice", async () => {
    m.mine.mockResolvedValue({ id: "e1", joinedAt: new Date(), answers: large, payerUserId: "resident-1" });
    await expect(joinServiceEnrollment("resident-1", "request-1", { answers: large, expectedTotalCents: 21_450 })).rejects.toMatchObject({ status: 409 });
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
