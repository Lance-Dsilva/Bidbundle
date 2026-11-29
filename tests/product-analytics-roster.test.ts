import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";
const m = vi.hoisted(() => ({ transaction:vi.fn(), existing:vi.fn(), audit:vi.fn(), create:vi.fn(), consent:vi.fn(), upsert:vi.fn(), query:vi.fn(), resolve:vi.fn(), profile:vi.fn(), auditId:"audit-import-1", count:1, actor:"admin-original" as string|null, community:"community", time:new Date("2026-01-02"), order:[] as string[] }));
vi.mock("@/lib/server/db",()=>({db:{community:{findUnique:vi.fn(async()=>({id:"community",type:"hoa",status:"active"}))},communityUnit:{findMany:m.existing,createMany:m.create,update:vi.fn()},hoaProfile:{findUnique:m.profile},adminAuditLog:{create:m.audit},$transaction:m.transaction}}));
vi.mock("@/lib/server/address-verification",()=>({hasDistinctAddress:(row:{addressLine1:string|null})=>!!row.addressLine1,isMaterialAddressChange:vi.fn(),resolveForStorage:m.resolve}));
import { importUnits } from "@/lib/server/hoa-units";
import { productEventUuid } from "@/lib/server/product-analytics";
const csv="label\nPRIVATE HOME LABEL";
beforeEach(()=>{
 vi.resetAllMocks();m.auditId="audit-import-1";m.count=1;m.actor="admin-original";m.community="community";m.time=new Date("2026-01-02");m.order=[];
 vi.stubEnv("PRODUCT_ANALYTICS_ENABLED","1");vi.stubEnv("POSTHOG_PROJECT_KEY","phc_fixture");vi.stubEnv("POSTHOG_HOST","https://us.i.posthog.com");
 m.existing.mockResolvedValue([]);m.create.mockReturnValue({kind:"insert"});m.audit.mockReturnValue({kind:"audit"});
 m.consent.mockResolvedValue({allowed:true,version:ANALYTICS_CONSENT_VERSION,epoch:"grant-original",grantedAt:new Date("2026-01-01")});
 m.transaction.mockImplementation(async arg=>{
  if(typeof arg==="function") {m.order.push("analytics");return arg({$queryRaw:m.query,productAnalyticsConsent:{findUnique:m.consent},productAnalyticsEvent:{upsert:m.upsert}});}
  m.order.push("committed");return [{count:m.count},{id:m.auditId,actorUserId:m.actor,communityId:m.community,createdAt:m.time}];
 });
 m.profile.mockImplementation(async()=>{m.order.push("geocoding");throw new Error("geocoding outage");});
});
afterEach(()=>{vi.unstubAllEnvs();vi.restoreAllMocks();});
it("uses the committed audit ID/time, original actor and only allowlisted community/role",async()=>{
 await importUnits("admin-original","community",{csv,commit:true});
 expect(m.order).toEqual(["committed","analytics"]);
 expect(m.upsert).toHaveBeenCalledWith({where:{id:productEventUuid({userId:"admin-original",event:"hoa_roster_imported",eventId:"audit-import-1"})},create:expect.objectContaining({userId:"admin-original",event:"hoa_roster_imported",occurredAt:m.time,consentEpoch:"grant-original",properties:{communityId:"community",role:"admin"}}),update:{}});
 expect(JSON.stringify(m.upsert.mock.calls)).not.toContain("PRIVATE HOME LABEL");
 expect(m.audit.mock.calls[0][0].select).toEqual({id:true,actorUserId:true,communityId:true,createdAt:true});
});
it.each(["preview","existing","raced-zero"])("does not emit for %s imports",async kind=>{
 if(kind==="existing")m.existing.mockResolvedValue([{label:"PRIVATE HOME LABEL"}]);if(kind==="raced-zero")m.count=0;
 await importUnits("admin-original","community",{csv,commit:kind!=="preview"});expect(m.upsert).not.toHaveBeenCalled();
});
it("does not capture before a failed roster transaction commits",async()=>{m.transaction.mockRejectedValueOnce(new Error("roster rollback"));await expect(importUnits("admin-original","community",{csv,commit:true})).rejects.toThrow("roster rollback");expect(m.consent).not.toHaveBeenCalled();expect(m.upsert).not.toHaveBeenCalled();});
it("captures committed rows before later geocoding throws",async()=>{
 await expect(importUnits("admin-original","community",{csv:"label,addressLine1\nPRIVATE HOME LABEL,PRIVATE ADDRESS",commit:true})).rejects.toThrow("geocoding outage");
 expect(m.order).toEqual(["committed","analytics","geocoding"]);expect(m.upsert).toHaveBeenCalledOnce();expect(JSON.stringify(m.upsert.mock.calls)).not.toContain("PRIVATE ADDRESS");
});
it("optional enqueue failure does not fail a committed import",async()=>{
 vi.spyOn(console,"warn").mockImplementation(()=>{});m.upsert.mockRejectedValue(new Error("analytics outage"));
 expect(await importUnits("admin-original","community",{csv,commit:true})).toMatchObject({committed:true});
});
it.each([false,true])("suppresses opted-out or later-regranted consent (allowed=%s)",async allowed=>{
 m.consent.mockResolvedValue({allowed,version:ANALYTICS_CONSENT_VERSION,epoch:"new-grant",grantedAt:new Date("2026-01-03")});
 await importUnits("admin-original","community",{csv,commit:true});expect(m.upsert).not.toHaveBeenCalled();
});
it("keeps imports distinct within one community while repeated audit identity deduplicates",async()=>{
 await importUnits("admin-original","community",{csv,commit:true});await importUnits("admin-original","community",{csv,commit:true});m.auditId="audit-import-2";await importUnits("admin-original","community",{csv,commit:true});
 const ids=m.upsert.mock.calls.map(([arg])=>arg.where.id);expect(ids[0]).toBe(ids[1]);expect(ids[2]).not.toBe(ids[0]);expect(m.upsert.mock.calls.every(([arg])=>Object.keys(arg.update).length===0)).toBe(true);
});
it.each([{actor:null,community:"community"},{actor:"other-admin",community:"community"},{actor:"admin-original",community:"other-community"}])("fails closed for unowned committed audit %j",async audit=>{
 Object.assign(m,audit);await importUnits("admin-original","community",{csv,commit:true});expect(m.upsert).not.toHaveBeenCalled();
});
it("remains locally disabled without configured analytics",async()=>{vi.stubEnv("PRODUCT_ANALYTICS_ENABLED","0");await importUnits("admin-original","community",{csv,commit:true});expect(m.consent).not.toHaveBeenCalled();});
