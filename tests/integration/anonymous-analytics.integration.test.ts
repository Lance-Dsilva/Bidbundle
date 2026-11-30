// Real isolated PostgreSQL and domain/trigger guards. All export transport is synthetic.
import {randomUUID,randomBytes} from 'node:crypto';
import {beforeAll,beforeEach,afterAll,it,expect,vi} from 'vitest';
import {db} from '@/lib/server/db';
import {grantAnonymousAnalytics,anonymousTokenHash,observeAnonymousAnalytics,linkAnonymousAnalytics,withdrawAnonymousAnalytics,withdrawLinkedAnonymousAnalytics,anonymousAnalyticsStatus,purgeExpiredAnonymousAnalytics} from '@/lib/server/anonymous-analytics';
import {setProductAnalyticsConsent,deliverProductAnalytics} from '@/lib/server/product-analytics';
import {createHoaRequest} from '@/lib/server/hoa-market';
import {hoaRequestCreateSchema} from '@/lib/validation/hoa';
import {setRequestSharing} from '@/lib/server/public-request-sharing';
vi.mock('@/lib/server/notifications',async original=>({...await original<object>(),scheduleOutboxDrain:vi.fn()}));
beforeAll(()=>{vi.stubEnv('PRODUCT_ANALYTICS_ENABLED','1');vi.stubEnv('POSTHOG_PROJECT_KEY','phc_synthetic_only');vi.stubEnv('POSTHOG_HOST','https://us.i.posthog.com');vi.stubEnv('PUBLIC_REQUEST_SHARING','1');vi.stubEnv('RATE_LIMIT_IDENTIFIER_SECRET','synthetic-anonymous-only');});
beforeEach(()=>vi.stubGlobal('fetch',vi.fn(async()=>Response.json({status:1}))));
afterAll(async()=>{await db.$disconnect();vi.unstubAllEnvs();vi.unstubAllGlobals();});
async function fixture(){
 const tag=randomUUID();const manager=await db.user.create({data:{clerkUserId:`anon-manager-${tag}`,email:`manager-${tag}@example.invalid`,fullName:'Synthetic manager',role:'hoa_staff',isVerified:true}});
 const resident=await db.user.create({data:{clerkUserId:`anon-resident-${tag}`,email:`resident-${tag}@example.invalid`,fullName:'Synthetic resident',role:'homeowner',isVerified:true}});
 const community=await db.community.create({data:{name:`anonymous-${tag}`,type:'hoa',hoaProfile:{create:{legalName:'Fixture HOA',addressLine1:'1 Fixture St',locality:'Austin',region:'TX',postalCode:'78758',totalHomes:2,latitude:30.4,longitude:-97.7,addressVerificationStatus:'verified'}}}});
 await db.communityStaffAssignment.create({data:{communityId:community.id,userId:manager.id,role:'hoa_manager',status:'active'}});
 const unit=await db.communityUnit.create({data:{communityId:community.id,label:'1'}});
 const invite=await db.communityInvitation.create({data:{communityId:community.id,unitId:unit.id,email:resident.email,role:'homeowner',invitedByUserId:manager.id}});
 const requestId=await createHoaRequest(manager.id,community.id,hoaRequestCreateSchema.parse({title:'Anonymous fixture',category:'landscaping',description:'Synthetic request observation',kind:'optional_group',publish:true,minHomes:2,enrollmentClosesAt:new Date(Date.now()+3600000).toISOString()}));
 await setRequestSharing(manager.id,requestId,'enable');const share=await db.requestPublicShare.findUniqueOrThrow({where:{requestId}}),communityShare=await db.communityPublicShare.findUniqueOrThrow({where:{communityId:community.id}});
 const token=(await grantAnonymousAnalytics())!;const source=await db.anonymousAnalyticsConsent.findUniqueOrThrow({where:{tokenHash:anonymousTokenHash(token)}});
 return{manager,resident,community,unit,invite,requestId,token,source,context:{kind:'request' as const,communityToken:communityShare.token,requestToken:share.token}};
}
it('requires explicit grant and current epoch; stores only deduplicated public source facts',async()=>{
 const f=await fixture();await observeAnonymousAnalytics(undefined,f.context);expect(await db.anonymousAnalyticsEvent.count({where:{consentId:f.source.id}})).toBe(0);
 await Promise.all([observeAnonymousAnalytics(f.token,f.context),observeAnonymousAnalytics(f.token,f.context)]);
 const event=await db.anonymousAnalyticsEvent.findFirstOrThrow({where:{consentId:f.source.id}});expect(event).toMatchObject({event:'request_viewed',requestId:f.requestId,communityId:f.community.id,consentEpoch:f.source.epoch});
 expect(await db.anonymousAnalyticsEvent.count({where:{consentId:f.source.id}})).toBe(1);expect(fetch).not.toHaveBeenCalled();
 await expect(db.anonymousAnalyticsEvent.create({data:{...event,id:randomUUID(),consentEpoch:randomUUID()}})).rejects.toThrow(/current consent/);
 await expect(db.anonymousAnalyticsEvent.create({data:{...event,id:randomUUID(),communityId:randomUUID()}})).rejects.toThrow();
 await expect(db.anonymousAnalyticsEvent.update({where:{id:event.id},data:{occurredAt:new Date(0)}})).rejects.toThrow(/Immutable/);
});
it('links only after separate account consent and preserves observation time across one-time retries',async()=>{
 const f=await fixture();await observeAnonymousAnalytics(f.token,f.context);
 expect(await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email)).toBe(false);await setProductAnalyticsConsent(f.resident.id,true);
 expect(await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email)).toBe(true);expect(await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email)).toBe(true);
 const original=await db.anonymousAnalyticsEvent.findFirstOrThrow({where:{consentId:f.source.id}}),event=await db.productAnalyticsEvent.findFirstOrThrow({where:{userId:f.resident.id}});expect(event.occurredAt).toEqual(original.occurredAt);expect(event.originAnonymousEventId).toBe(original.id);expect(await db.productAnalyticsEvent.count({where:{userId:f.resident.id}})).toBe(1);
 await observeAnonymousAnalytics(f.token,{kind:'invitation',invitationId:f.invite.id});expect(await db.anonymousAnalyticsEvent.count({where:{consentId:f.source.id}})).toBe(1);
 await setProductAnalyticsConsent(f.resident.id,false);await setProductAnalyticsConsent(f.resident.id,true);expect(await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email)).toBe(false);expect(await db.productAnalyticsEvent.count({where:{userId:f.resident.id}})).toBe(0);
});
it('requires homeowner account and verified recipient match for invitation linkage',async()=>{
 const f=await fixture();await observeAnonymousAnalytics(f.token,{kind:'invitation',invitationId:f.invite.id});await setProductAnalyticsConsent(f.manager.id,true);expect(await linkAnonymousAnalytics(f.token,f.manager.id,f.manager.email)).toBe(false);
 await setProductAnalyticsConsent(f.resident.id,true);expect(await linkAnonymousAnalytics(f.token,f.resident.id,'foreign@example.invalid')).toBe(false);
 await db.communityInvitation.update({where:{id:f.invite.id},data:{email:'different@example.invalid'}});
 await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email);expect(await db.productAnalyticsEvent.count({where:{userId:f.resident.id}})).toBe(0);
});
it('withdraws browser or account-linked consent and removes queued copies without regrant replay',async()=>{
 for(const accountWithdrawal of [false,true]){const f=await fixture();await observeAnonymousAnalytics(f.token,f.context);await setProductAnalyticsConsent(f.resident.id,true);await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email);
 if(accountWithdrawal)await withdrawLinkedAnonymousAnalytics(f.resident.id);else await withdrawAnonymousAnalytics(f.token);
 expect(await anonymousAnalyticsStatus(f.token)).toMatchObject({allowed:false});expect(await db.productAnalyticsEvent.count({where:{userId:f.resident.id}})).toBe(0);
 await expect(db.anonymousAnalyticsConsent.update({where:{id:f.source.id},data:{allowed:true,revokedAt:null}})).rejects.toThrow();}
});
it('serializes racing link and withdrawal without retaining queued observations',async()=>{
 const f=await fixture();await observeAnonymousAnalytics(f.token,f.context);await setProductAnalyticsConsent(f.resident.id,true);
 await Promise.all([linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email),withdrawAnonymousAnalytics(f.token)]);
 expect(await db.anonymousAnalyticsConsent.findUniqueOrThrow({where:{id:f.source.id}})).toMatchObject({allowed:false});expect(await db.productAnalyticsEvent.count({where:{userId:f.resident.id}})).toBe(0);
});
it('account deletion cascades linked source, observations and destination events',async()=>{
 const f=await fixture();await observeAnonymousAnalytics(f.token,f.context);await setProductAnalyticsConsent(f.resident.id,true);await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email);await db.user.delete({where:{id:f.resident.id}});
 expect(await db.anonymousAnalyticsConsent.count({where:{id:f.source.id}})).toBe(0);expect(await db.anonymousAnalyticsEvent.count({where:{consentId:f.source.id}})).toBe(0);expect(await db.productAnalyticsEvent.count({where:{userId:f.resident.id}})).toBe(0);
});

it('expires current consent, suppresses queued export, and purges local observations',async()=>{
 const f=await fixture(),token=randomBytes(32).toString('base64url'),grantedAt=new Date();
 const source=await db.anonymousAnalyticsConsent.create({data:{id:randomUUID(),tokenHash:anonymousTokenHash(token),epoch:randomUUID(),version:'anonymous-v1',grantedAt,expiresAt:new Date(grantedAt.getTime()+1200)}});
 await observeAnonymousAnalytics(token,f.context);await setProductAnalyticsConsent(f.resident.id,true);await linkAnonymousAnalytics(token,f.resident.id,f.resident.email);
 await new Promise(resolve=>setTimeout(resolve,1300));expect(await anonymousAnalyticsStatus(token)).toMatchObject({allowed:false});
 await deliverProductAnalytics(10);expect(fetch).not.toHaveBeenCalled();await purgeExpiredAnonymousAnalytics();
 expect(await db.anonymousAnalyticsConsent.count({where:{id:source.id}})).toBe(0);expect(await db.anonymousAnalyticsEvent.count({where:{consentId:source.id}})).toBe(0);expect(await db.productAnalyticsEvent.count({where:{userId:f.resident.id}})).toBe(0);
});
it('SQL rejects linking to non-homeowner or stale account epoch and forged destination properties',async()=>{
 const f=await fixture();await observeAnonymousAnalytics(f.token,f.context);await setProductAnalyticsConsent(f.manager.id,true);await setProductAnalyticsConsent(f.resident.id,true);
 const managerConsent=await db.productAnalyticsConsent.findUniqueOrThrow({where:{userId:f.manager.id}});
 await expect(db.anonymousAnalyticsConsent.update({where:{id:f.source.id},data:{linkedUserId:f.manager.id,linkedAccountEpoch:managerConsent.epoch,linkedAt:new Date(),linkVersion:'anonymous-link-v1'}})).rejects.toThrow(/Invalid analytics linkage/);
 await expect(db.anonymousAnalyticsConsent.update({where:{id:f.source.id},data:{linkedUserId:f.resident.id,linkedAccountEpoch:randomUUID(),linkedAt:new Date(),linkVersion:'anonymous-link-v1'}})).rejects.toThrow(/Invalid analytics linkage/);
 await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email);const destination=await db.productAnalyticsEvent.findFirstOrThrow({where:{userId:f.resident.id}});await db.productAnalyticsEvent.delete({where:{id:destination.id}});
 await expect(db.productAnalyticsEvent.create({data:{...destination,properties:{communityId:randomUUID(),requestId:f.requestId,role:'homeowner'}}})).rejects.toThrow(/provenance/);
 await withdrawAnonymousAnalytics(f.token);
});
it('SQL blocks invitation destination for a different recipient even when bearer linkage is valid',async()=>{
 const f=await fixture();await observeAnonymousAnalytics(f.token,{kind:'invitation',invitationId:f.invite.id});await setProductAnalyticsConsent(f.resident.id,true);
 await db.communityInvitation.update({where:{id:f.invite.id},data:{email:'other@example.invalid'}});await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email);
 const observation=await db.anonymousAnalyticsEvent.findFirstOrThrow({where:{consentId:f.source.id}}),account=await db.productAnalyticsConsent.findUniqueOrThrow({where:{userId:f.resident.id}});
 await expect(db.productAnalyticsEvent.create({data:{id:randomUUID(),userId:f.resident.id,event:'invite_opened',consentEpoch:account.epoch,occurredAt:observation.occurredAt,originAnonymousEventId:observation.id,properties:{communityId:f.community.id,role:'homeowner'}}})).rejects.toThrow(/provenance/);
 await withdrawAnonymousAnalytics(f.token);
});
it('disabled public capability prevents observation and only explicitly linked observations export',async()=>{
 const f=await fixture();await setRequestSharing(f.manager.id,f.requestId,'disable');await observeAnonymousAnalytics(f.token,f.context);expect(await db.anonymousAnalyticsEvent.count({where:{consentId:f.source.id}})).toBe(0);
 await setRequestSharing(f.manager.id,f.requestId,'enable');await observeAnonymousAnalytics(f.token,f.context);await deliverProductAnalytics();expect(fetch).not.toHaveBeenCalled();
 await setProductAnalyticsConsent(f.resident.id,true);await linkAnonymousAnalytics(f.token,f.resident.id,f.resident.email);await deliverProductAnalytics();expect(fetch).toHaveBeenCalledOnce();
 const payload=String(vi.mocked(fetch).mock.calls[0][1]?.body);expect(payload).not.toContain(f.token);expect(payload).not.toContain(f.resident.email);expect(payload).not.toContain(f.source.tokenHash);
 await withdrawAnonymousAnalytics(f.token);expect(await db.productAnalyticsEvent.count({where:{userId:f.resident.id}})).toBe(0);expect(await db.anonymousAnalyticsEvent.count({where:{consentId:f.source.id}})).toBe(0);
});
