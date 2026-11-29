import {Prisma} from "@/generated/prisma/client";
import { afterAll,beforeAll,expect,it,vi } from "vitest";
import pg from "pg";
const m=vi.hoisted(()=>({query:vi.fn()}));
vi.mock("@/lib/server/db",()=>({db:{community:{findUnique:async()=>({name:"Synthetic",_count:{units:10}})},$queryRaw:m.query}}));
import { getCommunityAnalytics } from "@/lib/server/community-analytics";
const url=process.env.ANALYTICS_AGGREGATE_TEST_URL;
let client:pg.Client;
beforeAll(async()=>{
 if(!url)return;const u=new URL(url);if(u.hostname!=="127.0.0.1"||u.port!=="53957"||u.pathname!=="/quality_test"||u.username!=="quality_test")throw Error("Owned local fixture required");
 client=new pg.Client({connectionString:url});await client.connect();await client.query("BEGIN");
 await client.query('CREATE TEMP TABLE "ProductAnalyticsConsent" ("userId" text,allowed boolean,version text,epoch text,"grantedAt" timestamptz) ON COMMIT DROP');
 await client.query('CREATE TEMP TABLE "ProductAnalyticsEvent" ("userId" text,event text,properties jsonb,"consentEpoch" text,"occurredAt" timestamptz) ON COMMIT DROP');
 await client.query('ALTER TABLE "ProductAnalyticsEvent" ADD COLUMN "originAnonymousEventId" text');
 await client.query('CREATE TEMP TABLE "AnonymousAnalyticsConsent" (id text,allowed boolean,"revokedAt" timestamptz,version text,"expiresAt" timestamptz,epoch text,"linkedUserId" text,"linkedAccountEpoch" text,"linkVersion" text,"linkedAt" timestamptz,"grantedAt" timestamptz) ON COMMIT DROP');
 await client.query('CREATE TEMP TABLE "AnonymousAnalyticsEvent" (id text,"consentId" text,"consentEpoch" text,event text,"communityId" text,"requestId" text,"occurredAt" timestamptz) ON COMMIT DROP');
 await client.query(`INSERT INTO "ProductAnalyticsConsent" VALUES ('good',true,'product-analytics-v1','current','2026-11-01'),('revoked',false,'product-analytics-v1','current','2026-11-01'),('oldversion',true,'old','current','2026-11-01')`);
 const rows=[['good','community1','current','2026-11-10'],['good','community1','current','2026-11-11'],['good','foreign','current','2026-11-10'],['revoked','community1','current','2026-11-10'],['oldversion','community1','current','2026-11-10'],['good','community1','prior','2026-11-10'],['good','community1','current','2026-10-31'],['good','community1','current','2027-01-01'],['missing','community1','current','2026-11-10']];
 for(const [user,community,epoch,time] of rows)await client.query('INSERT INTO "ProductAnalyticsEvent" ("userId",event,properties,"consentEpoch","occurredAt") VALUES ($1,\'payment_succeeded\',$2,$3,$4)',[user,JSON.stringify({communityId:community}),epoch,time]);
 for(const [user,request,community,epoch] of [['good','r1','community1','current'],['good','r1','community1','current'],['revoked','r1','community1','current'],['good','r2','foreign','current'],['good','r3','community1','prior']])await client.query('INSERT INTO "ProductAnalyticsEvent" ("userId",event,properties,"consentEpoch","occurredAt") VALUES ($1,\'bid_submitted\',$2,$3,$4)',[user,JSON.stringify({communityId:community,requestId:request}),epoch,'2026-11-12']);
 for(const user of ['wrong-order','wrong-request','other-role'])await client.query('INSERT INTO "ProductAnalyticsConsent" VALUES ($1,true,\'product-analytics-v1\',\'current\',\'2026-11-01\')',[user]);
 for(const user of ['good','wrong-order','wrong-request','other-role','revoked']){
  const sequence=[['invite_opened','2026-11-10',null],['request_viewed',user==='wrong-order'?'2026-11-12':'2026-11-11','a'],['joined',user==='wrong-order'?'2026-11-11':'2026-11-12',user==='wrong-request'?'b':'a'],['payment_succeeded','2026-11-13',user==='wrong-request'?'b':'a']];
  for(const [event,time,requestId] of sequence)await client.query('INSERT INTO "ProductAnalyticsEvent" ("userId",event,properties,"consentEpoch","occurredAt") VALUES ($1,$2,$3,\'current\',$4)',[user,event,JSON.stringify({communityId:'cohort',role:user==='other-role'&&event==='invite_opened'?'provider':'homeowner',...(requestId?{requestId}:{})}),time]);
 }
 m.query.mockImplementation(async(strings:TemplateStringsArray,...values:unknown[])=>{const query=Prisma.sql(strings,...values);const result=await client.query(query.text,query.values);return result.rows;});
 vi.stubEnv("PRODUCT_ANALYTICS_ENABLED","1");vi.stubEnv("POSTHOG_PROJECT_KEY","phc_fixture");vi.stubEnv("POSTHOG_HOST","https://us.i.posthog.com");
});
afterAll(async()=>{if(client){await client.query("ROLLBACK");await client.end();}vi.unstubAllEnvs();});
it.skipIf(!url)("executes the actual scoped consent aggregate in PostgreSQL without counting excluded rows",async()=>{
 const data=await getCommunityAnalytics("community1",new Date("2026-11-28T12:00:00Z"));expect(data?.metrics.find(m=>m.event==="payment_succeeded")).toMatchObject({events:2,people:1});
 expect(data?.bidsByRequest).toEqual([{requestId:"r1",bids:2,providers:1}]);
 const foreign=await getCommunityAnalytics("foreign",new Date("2026-11-28T12:00:00Z"));expect(foreign?.metrics.find(m=>m.event==="payment_succeeded")).toMatchObject({events:1,people:1});
});

it.skipIf(!url)("cohort requires consented homeowner invitation then ordered same-request stages",async()=>{
 const data=await getCommunityAnalytics("cohort",new Date("2026-11-28T12:00:00Z"));expect(data?.cohort).toEqual({invited:3,viewed:3,joined:1,paid:1});
 await client.query('UPDATE "ProductAnalyticsConsent" SET epoch=\'regranted\' WHERE "userId"=\'good\'');
 const revoked=await getCommunityAnalytics("cohort",new Date("2026-11-28T12:00:00Z"));expect(revoked?.cohort).toEqual({invited:2,viewed:2,joined:0,paid:0});
});
