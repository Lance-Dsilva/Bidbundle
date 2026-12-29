import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ auth: vi.fn(), guard: vi.fn(), get: vi.fn(), start: vi.fn(), confirm: vi.fn(), first: vi.fn(), pause: vi.fn() }));
vi.mock("@/lib/server/auth", () => ({ authorizeRequest: m.auth }));
vi.mock("@/lib/server/auth-guard", () => ({ guardHoaMutation: m.guard, guardFailureResponse: () => new Response("Limited", { status: 429 }) }));
vi.mock("@/lib/server/hoa-api", () => ({ requireHoaMutation: m.auth, validationErrorResponse: () => new Response("Invalid", { status: 400 }), requireHoaUser: m.auth, readHoaBody: async (request: Request) => ({ ok: true, value: await request.json() }), hoaErrorResponse: () => new Response("Error", { status: 503 }) }));
vi.mock("@/lib/server/service-template-enrollment", () => ({ getServiceEnrollment: m.get, joinServiceEnrollment: vi.fn(), cancelServiceEnrollment: vi.fn() }));
vi.mock("@/lib/server/rate-card-billing", () => ({ startEnrollmentBilling: m.start, confirmEnrollmentBilling: m.confirm, setFirstServiceDate: m.first }));
vi.mock("@/lib/server/recurring-plans", () => ({}));
vi.mock("@/lib/server/service-pause", () => ({ setServicePause: m.pause }));
import { POST } from "@/app/api/hoa/requests/[requestId]/service-enrollment/route";
import { POST as setDate } from "@/app/api/recurring-plans/first-service-date/route";

const post = (body: unknown) => POST(new Request("https://example.invalid", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ requestId: "r1" }) });
beforeEach(() => { vi.resetAllMocks(); m.auth.mockResolvedValue({ ok: true, user: { id: "actor" } }); m.guard.mockResolvedValue(null); });

describe("monthly billing routes (#122 part 3)", () => {
  it("starts card setup for the signed-in resident only with explicit consent", async () => {
    m.start.mockResolvedValue({ clientSecret: "secret", subscriptionId: "sub" });
    const ok = await post({ action: "start_billing", termsToken: "token", accepted: true });
    expect(await ok.json()).toEqual({ setup: { clientSecret: "secret", subscriptionId: "sub" } });
    expect(ok.headers.get("Cache-Control")).toContain("no-store");
    expect(m.start).toHaveBeenCalledWith("actor", "r1", expect.objectContaining({ termsToken: "token", accepted: true }));
    for (const bad of [{ accepted: false }, {}, { accepted: true, payerUserId: "other" }]) expect((await post({ action: "start_billing", termsToken: "token", ...bad })).status).toBe(400);
    expect(m.start).toHaveBeenCalledTimes(1);
  });

  it("confirms the card and returns the resident's own card view, never the stored record", async () => {
    m.confirm.mockResolvedValue({ customerId: "private" });
    m.get.mockResolvedValue({ requestId: "r1" });
    const response = await post({ action: "confirm_billing", subscriptionId: "sub", setupIntentId: "seti_ok" });
    expect(await response.json()).toEqual({ enrollment: { requestId: "r1" } });
    expect((await post({ action: "confirm_billing", subscriptionId: "sub", setupIntentId: "pi_wrong" })).status).toBe(400);
    expect(m.confirm).toHaveBeenCalledTimes(1);
  });

  it("pauses and resumes for the signed-in resident only (#131)", async () => {
    m.get.mockResolvedValue({ requestId: "r1" });
    expect(await (await post({ action: "pause" })).json()).toEqual({ enrollment: { requestId: "r1" } });
    await post({ action: "resume" });
    expect(m.pause.mock.calls).toEqual([["actor", "r1", true], ["actor", "r1", false]]);
    expect((await post({ action: "pause", payerUserId: "other" })).status).toBe(400);
    expect(m.pause).toHaveBeenCalledTimes(2);
  });

  it("sets the first service date for the signed-in provider", async () => {
    m.first.mockResolvedValue({ id: "plan" });
    const send = (body: unknown) => setDate(new Request("https://example.invalid", { method: "POST", body: JSON.stringify(body) }));
    expect((await send({ agreementId: "a", date: "2027-02-02" })).status).toBe(200);
    expect(m.first).toHaveBeenCalledWith("actor", "a", "2027-02-02");
    expect((await send({ agreementId: "a", date: "2027-02-02", providerUserId: "other" })).status).toBe(400);
    expect((await send({ agreementId: "a", date: "soon" })).status).toBe(400);
  });
});
