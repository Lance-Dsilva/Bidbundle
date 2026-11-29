import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ gate: vi.fn(), submit: vi.fn(), award: vi.fn(), bidCapture: vi.fn(), awardCapture: vi.fn() }));
vi.mock("@/lib/server/hoa-api", () => ({ requireProviderMutation: m.gate, requireHoaMutation: m.gate,
  readHoaBody: async (r: Request) => ({ ok: true, value: await r.json() }),
  validationErrorResponse: () => Response.json({ error: "invalid" }, { status: 400 }),
  hoaErrorResponse: () => Response.json({ error: "denied" }, { status: 403 }) }));
vi.mock("@/lib/server/hoa-market", () => ({ submitBid: m.submit, withdrawBid: vi.fn(), awardBid: m.award }));
vi.mock("@/lib/server/neighborhood-market", () => ({ getNeighborhoodRequest: async () => ({ id: "request" }) }));
vi.mock("@/lib/server/product-analytics-bidding", () => ({ captureBidSubmitted: m.bidCapture, captureRequestAwarded: m.awardCapture }));
import { PUT } from "@/app/api/provider/marketplace/requests/[requestId]/bid/route";
import { POST as hoaAward } from "@/app/api/hoa/requests/[requestId]/award/route";
import { POST as neighborhoodAward } from "@/app/api/homeowner/requests/[requestId]/award/route";
const context = { params: Promise.resolve({ requestId: "request" }) };
const bidBody = { amountCents: 10000, pricingBasis: "total", scope: "Original work" };
function request(body: unknown) { return new Request("https://bundleen.test/api/action", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }); }
beforeEach(() => { vi.resetAllMocks(); m.gate.mockResolvedValue({ ok: true, user: { id: "session-actor", role: "hoa_staff" } }); m.submit.mockResolvedValue({ id: "saved-bid" }); m.award.mockResolvedValue("saved-agreement"); });
it("captures a provider's saved bid only after successful submission using session identity", async () => {
  expect((await PUT(request(bidBody), context)).status).toBe(201);
  expect(m.bidCapture).toHaveBeenCalledWith("session-actor", "request", "saved-bid");
  expect(m.submit.mock.invocationCallOrder[0]).toBeLessThan(m.bidCapture.mock.invocationCallOrder[0]);
});
it("does not collect bids rejected by business authorization", async () => { m.submit.mockRejectedValue(new Error("provider denied")); expect((await PUT(request(bidBody), context)).status).toBe(403); expect(m.bidCapture).not.toHaveBeenCalled(); });
it("does not process an unauthenticated bid", async () => { m.gate.mockResolvedValue({ ok: false, response: Response.json({}, { status: 401 }) }); expect((await PUT(request(bidBody), context)).status).toBe(401); expect(m.submit).not.toHaveBeenCalled(); expect(m.bidCapture).not.toHaveBeenCalled(); });
it("does not trust bid request ownership or analytics timestamps supplied by the browser", async () => { expect((await PUT(request({ ...bidBody, userId: "foreign", occurredAt: "2026-01-01" }), context)).status).toBe(400); expect(m.submit).not.toHaveBeenCalled(); expect(m.bidCapture).not.toHaveBeenCalled(); });
it.each([["HOA", hoaAward, 201], ["neighborhood", neighborhoodAward, 200]] as const)("captures %s awards after commit and preserves the response", async (_label, handler, code) => {
  const r = await handler(request({ bidId: "bid" }), context); expect(r.status).toBe(code); expect(await r.json()).toMatchObject({ agreementId: "saved-agreement" });
  expect(m.awardCapture).toHaveBeenCalledWith("session-actor", "request", "saved-agreement"); expect(m.award.mock.invocationCallOrder[0]).toBeLessThan(m.awardCapture.mock.invocationCallOrder[0]);
});
it.each([["HOA", hoaAward], ["neighborhood", neighborhoodAward]] as const)("suppresses capture for %s domain authorization failures", async (_label, handler) => {
  m.award.mockRejectedValue(new Error("denied")); expect((await handler(request({ bidId: "bid" }), context)).status).toBe(403); expect(m.awardCapture).not.toHaveBeenCalled();
});
it.each([["HOA", hoaAward], ["neighborhood", neighborhoodAward]] as const)("keeps %s authentication before domain and analytics", async (_label, handler) => {
  m.gate.mockResolvedValue({ ok: false, response: Response.json({}, { status: 401 }) }); expect((await handler(request({ bidId: "bid" }), context)).status).toBe(401); expect(m.award).not.toHaveBeenCalled(); expect(m.awardCapture).not.toHaveBeenCalled();
});
