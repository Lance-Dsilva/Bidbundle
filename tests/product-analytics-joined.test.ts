import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ request: vi.fn(), membership: vi.fn(), existing: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn(), consent: vi.fn(), event: vi.fn(), query: vi.fn(), notify: vi.fn(), order: [] as string[], rejectCommit: false }));
vi.mock("@/lib/server/db", () => {
  const tx = { hoaServiceRequest: { findUnique: m.request }, hoaRequestParticipation: { findFirst: m.existing, create: m.create, update: m.update, count: m.count }, priceLadderCommitment: { findUnique: vi.fn() }, productAnalyticsConsent: { findUnique: m.consent }, productAnalyticsEvent: { upsert: m.event }, $queryRaw: m.query };
  return { db: { ...tx, $transaction: async (fn: (client: typeof tx) => unknown) => { const result = await fn(tx); if(m.rejectCommit) throw new Error("commit failed"); m.order.push("commit"); return result; } } };
});
vi.mock("@/lib/server/hoa", async original => ({ ...await original<typeof import("@/lib/server/hoa")>(), requireActiveResident: m.membership }));
vi.mock("@/lib/server/price-ladder", () => ({ notifyPriceLadderUnlock: m.notify }));
import { respondToOptionalRequest } from "@/lib/server/hoa-market";
import { captureJoinedProductEvent } from "@/lib/server/product-analytics-enrollment";
const time = new Date("2026-01-03");
const row = { id: "participation", requestId: "request", userId: "resident", response: "joined", joinedAt: new Date("2025-01-01"), updatedAt: time };
const request = { id: "request", communityId: "community", kind: "optional_group", status: "collecting_interest", participantsLockedAt: null, enrollmentClosesAt: new Date("2099-01-01"), maxHomes: 5, stripeTestEnrollmentRequired: false, priceCommitment: null, poolTemplate: null, participations: [] };
beforeEach(() => {
  vi.resetAllMocks(); m.order=[]; m.rejectCommit=false;
  vi.stubEnv("PRODUCT_ANALYTICS_ENABLED","1"); vi.stubEnv("POSTHOG_PROJECT_KEY","phc_fixture"); vi.stubEnv("POSTHOG_HOST","https://us.i.posthog.com");
  m.request.mockResolvedValue(request); m.membership.mockResolvedValue({unitId:"private-unit"}); m.existing.mockResolvedValue(null); m.count.mockResolvedValue(0); m.create.mockResolvedValue(row); m.update.mockResolvedValue(row);
  m.consent.mockImplementation(async()=>{m.order.push("consent"); return {allowed:true,version:"product-analytics-v1",epoch:"grant",grantedAt:new Date("2026-01-02")};});
});
afterEach(()=>{vi.unstubAllEnvs();vi.restoreAllMocks();});
it("captures first join only after commit using returned transition time and resident consent",async()=>{
  await respondToOptionalRequest("resident","request",{response:"joined"});
  expect(m.order).toEqual(["commit","consent","commit"]);
  expect(m.event).toHaveBeenCalledWith({where:{id:expect.any(String)},create:expect.objectContaining({userId:"resident",event:"joined",occurredAt:time,properties:{communityId:"community",requestId:"request",role:"homeowner"}}),update:{}});
  expect(m.consent).toHaveBeenCalledWith({where:{userId:"resident"}}); expect(JSON.stringify(m.event.mock.calls)).not.toContain("private-unit");
});
it("captures rejoin using persisted updatedAt, never original joinedAt",async()=>{
  m.existing.mockResolvedValue({id:row.id,response:"declined"}); await respondToOptionalRequest("resident","request",{response:"joined"});
  expect(m.update).toHaveBeenCalled();expect(m.event.mock.calls[0][0].create.occurredAt).toEqual(time);
});
it.each(["same-state","decline"])("does not emit %s responses",async kind=>{
  if(kind==="same-state")m.existing.mockResolvedValue({id:row.id,response:"joined"});
  await respondToOptionalRequest("resident","request",{response:kind==="decline"?"declined":"joined"});expect(m.event).not.toHaveBeenCalled();
});
it("does not emit when the business transaction fails to commit",async()=>{m.rejectCommit=true;await expect(respondToOptionalRequest("resident","request",{response:"joined"})).rejects.toThrow("commit failed");expect(m.consent).not.toHaveBeenCalled();});
it("does not emit when authorization fails",async()=>{m.membership.mockRejectedValue(new Error("denied"));await expect(respondToOptionalRequest("resident","request",{response:"joined"})).rejects.toThrow("denied");expect(m.create).not.toHaveBeenCalled();expect(m.event).not.toHaveBeenCalled();});
it("does not emit for a card-required join via the ordinary path",async()=>{m.request.mockResolvedValue({...request,stripeTestEnrollmentRequired:true});await expect(respondToOptionalRequest("resident","request",{response:"joined"})).rejects.toMatchObject({status:409});expect(m.event).not.toHaveBeenCalled();});
it.each(["absent","revoked","old-version","later-grant"])("respects %s consent",async kind=>{m.consent.mockResolvedValue(kind==="absent"?null:{allowed:kind!=="revoked",version:kind==="old-version"?"old":"product-analytics-v1",epoch:"grant",grantedAt:new Date(kind==="later-grant"?"2026-01-04":"2026-01-01")});await respondToOptionalRequest("resident","request",{response:"joined"});expect(m.event).not.toHaveBeenCalled();});
it.each([{userId:"other"},{requestId:"other"},{response:"declined"},{updatedAt:new Date("invalid")},{updatedAt:new Date("2100-01-01")}])("fails closed for invalid returned evidence %j",async delta=>{m.create.mockResolvedValue({...row,...delta});await respondToOptionalRequest("resident","request",{response:"joined"});expect(m.event).not.toHaveBeenCalled();});
it("same evidence deduplicates but a later rejoin has a different identity",async()=>{
  await captureJoinedProductEvent("resident","request","community",row);await captureJoinedProductEvent("resident","request","community",row);await captureJoinedProductEvent("resident","request","community",{...row,updatedAt:new Date("2026-01-04")});
  const ids=m.event.mock.calls.map(([arg])=>arg.where.id);expect(ids[0]).toBe(ids[1]);expect(ids[2]).not.toBe(ids[0]);
});
it("optional analytics failure does not fail successful join",async()=>{vi.spyOn(console,"warn").mockImplementation(()=>{});m.event.mockRejectedValue(new Error("offline"));await expect(respondToOptionalRequest("resident","request",{response:"joined"})).resolves.toBeUndefined();});
it("disabled configuration performs no analytics query",async()=>{vi.stubEnv("PRODUCT_ANALYTICS_ENABLED","0");await respondToOptionalRequest("resident","request",{response:"joined"});expect(m.consent).not.toHaveBeenCalled();});
it("captures recipient tier evidence only after ordinary HOA commit",async()=>{vi.stubEnv("STRIPE_TEST_PAYMENTS","0");m.request.mockResolvedValue({...request,priceCommitment:{id:"c"}});m.notify.mockResolvedValue([{userId:"neighbor",requestId:"request",communityId:"community",commitmentId:"c",minHomes:2,createdAt:time}]);await respondToOptionalRequest("resident","request",{response:"joined"});expect(m.event.mock.calls.some(([x])=>x.create.event==="tier_unlocked"&&x.create.userId==="neighbor")).toBe(true);expect(m.order[0]).toBe("commit");});
it("does not capture returned tier evidence after HOA rollback",async()=>{vi.stubEnv("STRIPE_TEST_PAYMENTS","0");m.request.mockResolvedValue({...request,priceCommitment:{id:"c"}});m.notify.mockResolvedValue([{userId:"neighbor",requestId:"request",communityId:"community",commitmentId:"c",minHomes:2,createdAt:time}]);m.rejectCommit=true;await expect(respondToOptionalRequest("resident","request",{response:"joined"})).rejects.toThrow();expect(m.event).not.toHaveBeenCalled();});
