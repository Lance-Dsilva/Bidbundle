import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ auth: vi.fn(), limit: vi.fn(), create: vi.fn(), status: vi.fn(), prepare: vi.fn() }));
vi.mock("@/lib/server/auth", () => ({ authorizeRequest: m.auth }));
vi.mock("@/lib/server/auth-guard", () => ({ guardHoaMutation: m.limit, guardFailureResponse: () => Response.json({ error: "Limited" }, { status: 429 }) }));
vi.mock("@/lib/server/hoa-api", () => ({ readHoaBody: async (r: Request) => ({ ok: true, value: await r.json() }) }));
vi.mock("@/lib/server/stripe-sandbox-trial", () => ({ createSandboxTrial: m.create, getSandboxTrial: m.status, prepareSandboxTrial: m.prepare }));
import { POST, GET } from "@/app/api/payments/sandbox-trial/route";
const body = { action: "checkout", signature: "a".repeat(64), requestId: "11111111-1111-4111-8111-111111111111", requestedAt: 123456 };
function request(value: unknown = body, origin = "https://bundleen.com") { return new Request("https://bundleen.com/api/payments/sandbox-trial", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(value) }); }
function privateResponse(r: Response) { expect(r.headers.get("cache-control")).toBe("private, no-store"); expect(r.headers.get("referrer-policy")).toBe("no-referrer"); }
beforeEach(() => { vi.resetAllMocks(); m.auth.mockResolvedValue({ ok: true, user: { id: "session-user", isVerified: true } }); m.limit.mockResolvedValue(null); m.create.mockResolvedValue({ sessionId: "cs_test_example", status: "open", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_example" }); m.status.mockResolvedValue({ status: "paid", amountCents: 100, currency: "usd" }); });
it("passes only server session ownership and strict request fields", async () => { const r = await POST(request()); expect(r.status).toBe(200); privateResponse(r); expect(m.create).toHaveBeenCalledWith("session-user", { requestId: body.requestId, requestedAt: body.requestedAt, signature: body.signature }); });
it.each([{ ...body, userId: "foreign" }, { ...body, amount: 1 }, { ...body, success_url: "https://attacker.invalid" }, { ...body, requestId: "bad" }])("rejects injected authority/pricing/redirect or invalid ID %j", async b => { expect((await POST(request(b))).status).toBe(400); expect(m.create).not.toHaveBeenCalled(); });
it.each(["", "https://attacker.invalid"])("rejects missing/cross-site origin %s before authentication", async origin => { const r = await POST(request(body, origin)); expect(r.status).toBe(403); privateResponse(r); expect(m.auth).not.toHaveBeenCalled(); });
it("rejects cross-site fetch metadata", async () => { const r = request(); r.headers.set("sec-fetch-site", "cross-site"); expect((await POST(r)).status).toBe(403); expect(m.auth).not.toHaveBeenCalled(); });
it.each([401, 403])("preserves private authentication denial %s", async status => { m.auth.mockResolvedValue({ ok: false, response: Response.json({ error: "denied" }, { status }) }); const r = await POST(request()); expect(r.status).toBe(status); privateResponse(r); expect(m.create).not.toHaveBeenCalled(); });
it("rejects unverified accounts before rate/remote calls", async () => { m.auth.mockResolvedValue({ ok: true, user: { id: "session-user", isVerified: false } }); expect((await POST(request())).status).toBe(403); expect(m.limit).not.toHaveBeenCalled(); expect(m.create).not.toHaveBeenCalled(); });
it("rate limits create and status, before remote calls", async () => { m.limit.mockResolvedValue({ status: 429 }); expect((await POST(request())).status).toBe(429); expect((await GET(new Request("https://bundleen.com/api/payments/sandbox-trial?session_id=cs_test_example"))).status).toBe(429); expect(m.create).not.toHaveBeenCalled(); expect(m.status).not.toHaveBeenCalled(); });
it("gets the owned summary privately without trusting a success query flag", async () => { const r = await GET(new Request("https://bundleen.com/api/payments/sandbox-trial?session_id=cs_test_example")); expect(await r.json()).toEqual({ status: "paid", amountCents: 100, currency: "usd" }); privateResponse(r); expect(m.status).toHaveBeenCalledWith("session-user", "cs_test_example"); });
it.each(["", "?session_id=cs_test_example&session_id=cs_test_other", "?session_id=cs_test_example&paid=true"])("rejects ambiguous status query %s", async query => { expect((await GET(new Request(`https://bundleen.com/api/payments/sandbox-trial${query}`))).status).toBe(404); expect(m.status).not.toHaveBeenCalled(); });
it("sanitizes SDK/internal errors without returning secrets or customer data", async () => { m.create.mockRejectedValue(new Error("sk_test_secret customer@example.test")); const r = await POST(request()); expect(r.status).toBe(503); expect(await r.text()).not.toMatch(/sk_test_secret|customer@example/); privateResponse(r); });

it("prepares a signed attempt only for the current verified user without creating Checkout", async () => {
  m.prepare.mockResolvedValue({ requestId: body.requestId, requestedAt: body.requestedAt, signature: body.signature });
  expect((await POST(request({ action: "prepare" }))).status).toBe(200);
  expect(m.prepare).toHaveBeenCalledWith("session-user"); expect(m.create).not.toHaveBeenCalled();
});
