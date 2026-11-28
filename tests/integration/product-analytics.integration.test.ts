import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/server/db";
import { deliverProductAnalytics, enqueueProductEvent, setProductAnalyticsConsent } from "@/lib/server/product-analytics";
const url = new URL(process.env.DATABASE_URL ?? "https://disabled.invalid");
if (url.hostname !== "127.0.0.1" || url.port !== "53957" || url.pathname !== "/bundleen_analytics_test") throw new Error("Analytics integration suite requires its dedicated loopback test database.");
const userId = "analytics57_fixture_user";
const eventInput = () => ({ occurredAt: new Date(), userId, event: "payment_succeeded" as const, eventId: "evt_test_one", properties: { role: "homeowner" as const } });
beforeAll(async () => {
  vi.stubEnv("PRODUCT_ANALYTICS_ENABLED", "1"); vi.stubEnv("POSTHOG_PROJECT_KEY", "phc_test_only"); vi.stubEnv("POSTHOG_HOST", "https://us.i.posthog.com");
  await db.user.upsert({ where: { id: userId }, update: {}, create: { id: userId, clerkUserId: "analytics57_fixture", email: "analytics57@example.invalid", fullName: "Synthetic analytics fixture" } });
});
beforeEach(async () => {
  await db.productAnalyticsEvent.deleteMany({ where: { userId } });
  await setProductAnalyticsConsent(userId, true);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ status: 1 })));
});
afterAll(async () => { await db.user.delete({ where: { id: userId } }); await db.$disconnect(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
describe("real PostgreSQL analytics lifecycle", () => {
  it("deduplicates concurrent retries in the business transaction", async () => {
    await Promise.all(Array.from({ length: 8 }, () => db.$transaction((tx) => enqueueProductEvent(tx, eventInput()))));
    expect(await db.productAnalyticsEvent.count({ where: { userId } })).toBe(1);
  });
  it("rolls back event with failed business transaction", async () => {
    await expect(db.$transaction(async (tx) => { await enqueueProductEvent(tx, eventInput()); throw new Error("business rollback"); })).rejects.toThrow("business rollback");
    expect(await db.productAnalyticsEvent.count({ where: { userId } })).toBe(0);
  });
  it("revocation deletes pending data and re-opt-in does not replay it", async () => {
    await db.$transaction((tx) => enqueueProductEvent(tx, eventInput()));
    await setProductAnalyticsConsent(userId, false); await setProductAnalyticsConsent(userId, true);
    await deliverProductAnalytics(); expect(fetch).not.toHaveBeenCalled();
  });
  it("concurrent drains send a queued event once", async () => {
    await db.$transaction((tx) => enqueueProductEvent(tx, eventInput()));
    await Promise.all([deliverProductAnalytics(), deliverProductAnalytics()]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await db.productAnalyticsEvent.count({ where: { userId, deliveredAt: { not: null } } })).toBe(1);
  });
  it("failed delivery remains pending and is backed off", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("synthetic outage")));
    await db.$transaction((tx) => enqueueProductEvent(tx, eventInput()));
    expect((await deliverProductAnalytics()).failed).toBe(1);
    const row = await db.productAnalyticsEvent.findFirstOrThrow({ where: { userId } });
    expect(row.deliveredAt).toBeNull(); expect(row.attempts).toBe(1); expect(row.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
  });
  it("rejects pre-grant business events and missing timestamps", async () => {
    const consent=await db.productAnalyticsConsent.findUniqueOrThrow({where:{userId}});
    await db.$transaction(async tx=>{
      await enqueueProductEvent(tx,{...eventInput(),occurredAt:new Date(consent.grantedAt.getTime()-1)});
      const {occurredAt,...missing}=eventInput();await enqueueProductEvent(tx,missing);
    });
    expect(await db.productAnalyticsEvent.count({where:{userId}})).toBe(0);
  });
  it("same consent retry preserves grant, but revoke/regrant rotates epoch", async()=>{
    const first=await db.productAnalyticsConsent.findUniqueOrThrow({where:{userId}});
    await setProductAnalyticsConsent(userId,true);
    expect(await db.productAnalyticsConsent.findUniqueOrThrow({where:{userId}})).toMatchObject({epoch:first.epoch,grantedAt:first.grantedAt});
    await setProductAnalyticsConsent(userId,false);await setProductAnalyticsConsent(userId,true);
    expect((await db.productAnalyticsConsent.findUniqueOrThrow({where:{userId}})).epoch).not.toBe(first.epoch);
  });
  it("suppresses an old epoch even after current consent is allowed",async()=>{
    await db.$transaction(tx=>enqueueProductEvent(tx,eventInput()));
    await db.productAnalyticsConsent.update({where:{userId},data:{epoch:'synthetic-new-epoch'}});
    expect((await deliverProductAnalytics()).suppressed).toBe(1);expect(fetch).not.toHaveBeenCalled();
  });
  it("HTTP200 without numeric success acknowledgment stays pending",async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({status:0})));
    await db.$transaction(tx=>enqueueProductEvent(tx,eventInput()));
    expect((await deliverProductAnalytics()).failed).toBe(1);
    expect((await db.productAnalyticsEvent.findFirstOrThrow({where:{userId}})).deliveredAt).toBeNull();
  });
  it("initial consent writers wait on the stable user lock",async()=>{
    await db.productAnalyticsConsent.delete({where:{userId}});
    let release!:()=>void;let locked!:()=>void;
    const held=new Promise<void>(r=>locked=r);const gate=new Promise<void>(r=>release=r);
    let pid=0;
    const blocker=db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
      const rows=await tx.$queryRaw<Array<{pid:number}>>`SELECT pg_backend_pid() AS pid`;pid=rows[0].pid;locked();await gate;
    },{timeout:10000});
    await held;
    const writes=Promise.all([setProductAnalyticsConsent(userId,true),setProductAnalyticsConsent(userId,false)]);
    try {
      let blocked=false;
      for(let i=0;i<100&&!blocked;i++){
        const rows=await db.$queryRaw<Array<{blocked:boolean}>>`SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE ${pid} = ANY(pg_blocking_pids(pid))) AS blocked`;
        blocked=rows[0].blocked;if(!blocked)await new Promise(r=>setTimeout(r,10));
      }
      expect(blocked).toBe(true);
    }finally{release();await blocker;await writes;}
    expect(await db.productAnalyticsConsent.count({where:{userId}})).toBe(1);
  });

  it("revocation waits for an in-flight export, then suppresses future exports",async()=>{
    await db.$transaction(tx=>enqueueProductEvent(tx,eventInput()));
    let release!:()=>void;let entered!:()=>void;
    const barrier=new Promise<void>(r=>release=r);const inside=new Promise<void>(r=>entered=r);
    vi.stubGlobal('fetch',vi.fn(async()=>{entered();await barrier;return Response.json({status:1});}));
    const drain=deliverProductAnalytics();await inside;
    const revoke=setProductAnalyticsConsent(userId,false);
    try{
      let blocked=false;
      for(let i=0;i<100&&!blocked;i++){
        const rows=await db.$queryRaw<Array<{blocked:boolean}>>`SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND cardinality(pg_blocking_pids(pid))>0 AND query LIKE '%ProductAnalyticsConsent%') AS blocked`;
        blocked=rows[0].blocked;if(!blocked)await new Promise(r=>setTimeout(r,10));
      }
      expect(blocked).toBe(true);
    }finally{release();await drain;await revoke;}
    expect((await db.productAnalyticsConsent.findUniqueOrThrow({where:{userId}})).allowed).toBe(false);
    await deliverProductAnalytics();expect(fetch).toHaveBeenCalledTimes(1);
  });

});
