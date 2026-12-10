import { recurringConsentToken } from "@/lib/server/recurring-plans";
// Real PostgreSQL domain/trigger tests. Fresh unique fixtures are retained only in the owned disposable database.
// Stripe and Blob transports are mocked; this suite does not claim processor or browser acceptance.
import { createHash, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { beforeAll, afterAll, beforeEach, describe, it, expect, vi } from "vitest";
const injection = vi.hoisted(() => ({ db: null as PrismaClient | null }));
vi.mock("@/lib/server/db", () => ({ db: new Proxy({}, { get(_target, key) { const db = injection.db!; const v = Reflect.get(db, key); return typeof v === "function" ? v.bind(db) : v; } }) }));
const processor=vi.hoisted(()=>({createIntent:vi.fn(),retrieveIntent:vi.fn(),confirmIntent:vi.fn(),balance:vi.fn(),account:vi.fn(),charge:vi.fn(),createTransfer:vi.fn(),listTransfers:vi.fn(),retrieveTransfer:vi.fn(),createRefund:vi.fn(),listRefunds:vi.fn(),retrieveRefund:vi.fn(),createReversal:vi.fn(),listReversals:vi.fn(),retrieveReversal:vi.fn()}));
vi.mock("stripe",()=>({default:class {
 paymentIntents={create:processor.createIntent,retrieve:processor.retrieveIntent,confirm:processor.confirmIntent};
 balance={retrieve:processor.balance};accounts={retrieve:processor.account};charges={retrieve:processor.charge};
 transfers={create:processor.createTransfer,list:processor.listTransfers,retrieve:processor.retrieveTransfer,createReversal:processor.createReversal,listReversals:processor.listReversals,retrieveReversal:processor.retrieveReversal};
 refunds={create:processor.createRefund,list:processor.listRefunds,retrieve:processor.retrieveRefund};
}}));
vi.mock("@vercel/blob", () => ({ put: vi.fn(async () => ({})), del: vi.fn(), get: vi.fn() }));
vi.mock("@/lib/server/notifications", async original => ({ ...await original<object>(), scheduleOutboxDrain: vi.fn() }));
import { createHoaRequest, respondToOptionalRequest, transitionHoaRequest, submitBid, awardBid, saveDayPlan, updateVisitStatus } from "@/lib/server/hoa-market";
import { hoaRequestCreateSchema, bidSubmitSchema } from "@/lib/validation/hoa";
import { storeProviderCredential } from "@/lib/server/provider-credentials";
import { updateProviderAdministration } from "@/lib/server/providers-admin";

import { createNeighborReferralLink, attributeNeighborReferral, reserveReferralCredit, recordReferralPaymentSuccess, recordReferralPaymentRefund, getNeighborCreditSummary } from "@/lib/server/referral-credits";
import { getVisitBillingOffer, acceptVisitBillingOffer, saveVerifiedStripeTestCard } from "@/lib/server/visit-billing-consent";
import { prepareStripeTestPayment, chargeStripeTestVisit } from "@/lib/server/stripe-test-payments";
import { transferStripeTestPayment } from "@/lib/server/stripe-test-transfers";
import { requestStripeTestRefund, processStripeTestRefund } from "@/lib/server/stripe-test-refunds";
import { proposeRecurringPlan, acceptRecurringPlan, getRecurringOffer, sealRecurringMonth } from "@/lib/server/recurring-plans";
import { chargeRecurringSource } from "@/lib/server/recurring-payments";
import { transferRecurringCharge } from "@/lib/server/recurring-transfers";
import { requestRecurringRefund, processRecurringRefund } from "@/lib/server/recurring-refunds";
import { referralPaymentChargeHold } from "@/lib/server/referral-payment-evidence";
import { setHoaShareRate } from "@/lib/server/hoa-revenue-share";
import { setRequestSharing } from "@/lib/server/public-request-sharing";
let first: PrismaClient;
async function run<T>(_db: PrismaClient, work: () => Promise<T>) { return work(); }
beforeAll(() => { vi.stubGlobal("fetch",vi.fn(async()=>{throw new Error("Remote transport forbidden in referral ledger tests")})); vi.stubEnv("PUBLIC_REQUEST_SHARING","1"); vi.stubEnv("PROVIDER_DOCUMENT_BLOB_READ_WRITE_TOKEN","synthetic-referral-only"); first = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL! }) }); injection.db = first; });
afterAll(async () => { await first?.$disconnect(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
async function seed(category = "pool_care", options: { notifyEmail?: boolean; totalOccurrences?: number; paid?: boolean; reciprocal?:boolean } = {}) {
  const tag = `share44-${randomUUID()}`;
  const admin = await first.user.create({ data: { clerkUserId: `${tag}-admin`, email: `${tag}-admin@example.invalid`,
    fullName: "Isolated admin", role: "admin", isVerified: true,
    adminAccess: { create: { email: `${tag}-admin@example.invalid`, status: "active", level: "admin" } } } });
  const manager = await first.user.create({ data: { clerkUserId: `${tag}-manager`, email: `${tag}-manager@example.invalid`, fullName: "Isolated manager", role: "hoa_staff" } });
  const community = await first.community.create({ data: { name: tag, type: "hoa", hoaProfile: { create: {
    legalName: tag, addressLine1: "1 Fixture St", locality: "Austin", region: "TX", postalCode: "78758", totalHomes: 2,
    latitude: 30.4, longitude: -97.7, addressVerificationStatus: "verified",
  } } } });
  await first.communityStaffAssignment.create({ data: { communityId: community.id, userId: manager.id, role: "hoa_manager", status: "active" } });
  const residents: Array<{ user: { id: string; email: string }; unit: { id: string } }> = [];
  for (let index = 0; index < 2; index++) {
    const user = await first.user.create({ data: { clerkUserId: `${tag}-resident-${index}`, email: `${tag}-resident-${index}@example.invalid`,
      fullName: `Owned resident ${index}`, role: "homeowner", isVerified: true,
      homeownerProfile: { create: { notifyEmail: options.notifyEmail ?? false } } } });
    const unit = await first.communityUnit.create({ data: { communityId: community.id, label: `Fixture unit ${index}`, occupancyStatus:"occupied" } });
    await first.communityMembership.create({ data: { communityId: community.id, userId: user.id, unitId: unit.id, status: "active" } });
    residents.push({ user, unit });
  }
  const provider = await first.user.create({ data: { clerkUserId: `${tag}-provider`, email: `${tag}-provider@example.invalid`,
    fullName: "Isolated provider", role: "provider", isVerified: true,
    providerProfile: { create: { companyName: "Fixture provider", trades: [category], accountStatus: "active",
      licenseNumber: `${tag}-LICENSE`, licenseState: "TX", insuranceProvider: "Fixture insurer", insurancePolicyNumber: `${tag}-POLICY` } },
    providerServiceAreas: { create: { label: "Owned service area", centerLatitude: 30.4, centerLongitude: -97.7, radiusMiles: 10, postalCodes: [] } },
  } });
  for (const kind of ["license", "insurance"] as const) {
    await run(first, () => storeProviderCredential(provider.id, kind, new Blob([`%PDF-1.7\n${kind}\n%%EOF`], { type: "application/pdf" })));
    const profile = await first.providerProfile.findUniqueOrThrow({ where: { userId: provider.id }, include: { licenseDocument: true, insuranceDocument: true } });
    const document = kind === "license" ? profile.licenseDocument! : profile.insuranceDocument!;
    await run(first, () => updateProviderAdministration(admin, provider.id, {
      [kind]: "verify", expectedUpdatedAt: profile.updatedAt.toISOString(), [`${kind}DocumentId`]: document.id,
      [`${kind}DocumentChecksum`]: document.checksum, [`${kind}ExpiresOn`]: "2099-12-31",
      ...(kind === "insurance" ? { insuranceCoverageCents: 100000000, insuranceAdditionalInsured: true } : {}),
    }));
  }
  const requestId = await run(first, () => createHoaRequest(manager.id, community.id, hoaRequestCreateSchema.parse({
    title: tag, category, description: "Owned service quality test", kind: options.paid ? "optional_group" : "compulsory_recurring", publish: true,
    ...(options.paid ? { minHomes: 2, enrollmentClosesAt: new Date(Date.now()+3600000).toISOString() } : {}),
    recurrenceLabel: "Daily", recurrenceIntervalDays: 1, totalOccurrences: options.totalOccurrences ?? 1,
    biddingClosesAt: new Date(Date.now() + 3600000).toISOString(),
  })));
  await setRequestSharing(manager.id,requestId,'enable');
  vi.stubEnv('REFERRAL_CREDITS','1'); vi.stubEnv('STRIPE_TEST_PAYMENTS','1');
  const referralLink=await createNeighborReferralLink(residents[0].user.id,requestId);
  const reverseLink=options.reciprocal?await createNeighborReferralLink(residents[1].user.id,requestId):null;
  const reverseCode=reverseLink?new URL(reverseLink.path,"https://synthetic.invalid").searchParams.get("ref"):null;
  const code=new URL(referralLink.path,'https://synthetic.invalid').searchParams.get('ref')!;
  vi.stubEnv('STRIPE_TEST_PAYMENTS','0');
  if (options.paid) {
    for (const resident of residents) await respondToOptionalRequest(resident.user.id, requestId, { response: "joined" });
    vi.stubEnv('STRIPE_TEST_PAYMENTS','1');
    if(reverseCode){
      let arrivals=0;let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve});
      await Promise.all([0,1].map(index=>first.$transaction(async tx=>{
        await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
        await tx.$queryRaw`SELECT id FROM "CommunityUnit" WHERE id=${residents[index].unit.id} FOR NO KEY UPDATE`;
        if(++arrivals===2)release();await gate;
        await attributeNeighborReferral(tx,residents[index].user.id,requestId,index===0?reverseCode:code);
      },{timeout:8000})));
    }else await first.$transaction(tx=>attributeNeighborReferral(tx,residents[1].user.id,requestId,code));
    vi.stubEnv('STRIPE_TEST_PAYMENTS','0');
    await transitionHoaRequest(manager.id, requestId, { action: "open_bidding", biddingClosesAt: new Date(Date.now()+3600000).toISOString() });
  }
  const bid = await run(first, () => submitBid(provider.id, requestId, bidSubmitSchema.parse({
    proposedStartDate:new Date(Date.now()-3*86400000).toISOString(), amountCents: options.paid ? 2002 : 10000, pricingBasis: "total", scope: "Fixture whole-job service",
    validUntil: new Date(Date.now() + 86400000).toISOString(),
  })));
  const agreementId = await run(first, () => awardBid(manager.id, requestId, { bidId: bid.id, expectedBidVersion: bid.version }));
  const occurrence = await first.serviceOccurrence.findFirstOrThrow({ where: { agreementId } });
  const unscheduled = await first.serviceVisit.findMany({ where: { occurrenceId: occurrence.id } });
  await run(first, () => saveDayPlan(provider.id, occurrence.id, { publish: true,
    stops: unscheduled.map((visit, index) => ({ visitId: visit.id, stopRank: index + 1, windowStart: "10:00", windowEnd: "11:00" })) }));
  const visits = await first.serviceVisit.findMany({ where: { occurrenceId: occurrence.id } });
  const ownVisit = visits.find(visit => visit.unitId === residents[0].unit.id)!;
  const otherVisit = visits.find(visit => visit.unitId === residents[1].unit.id)!;
  return { code, tag, admin, manager, community, residents, provider, requestId, agreementId, occurrence, visits, ownVisit, otherVisit };
}

async function fixture(ownPayment=true,reciprocal=false,billingSetup=false) {
 const f=await seed("landscaping",{paid:true,reciprocal});
 if(billingSetup){
  const user=f.residents[0].user;
  await first.user.update({where:{id:user.id},data:{stripeTestCustomerId:`cus_${user.id}`}});
  await first.providerProfile.update({where:{userId:f.provider.id},data:{stripeTestAccountId:`acct_${f.tag}`,stripeTestPayoutStatus:"active"}});
  await first.adminAccessGrant.update({where:{userId:f.admin.id},data:{level:"owner"}});
  const offer=await getVisitBillingOffer(user.id,f.agreementId);
  const accepted=await acceptVisitBillingOffer(user.id,f.agreementId,offer.termsToken);
  await saveVerifiedStripeTestCard(user.id,f.agreementId,{termsToken:offer.termsToken,acceptedAt:accepted.acceptedAt!},{customerId:`cus_${user.id}`,paymentMethodId:`pm_${user.id}`,setupIntentId:`seti_${user.id}`,brand:"visa",last4:"4242"});
 }
 for(const visit of f.visits) await updateVisitStatus(f.provider.id,visit.id,{status:"completed",completionNote:null});
 const payments=[];
 for(const [index,visit] of f.visits.entries()) {
  const resident=f.residents.find(r=>r.unit.id===visit.unitId)!;
  if(!ownPayment && resident.user.id===f.residents[0].user.id) continue;
  payments.push(await first.stripeTestPayment.create({data:{visitId:visit.id,requestId:f.requestId,agreementId:f.agreementId,communityId:f.community.id,residentUserId:resident.user.id,providerUserId:f.provider.id,unitId:resident.unit.id,customerId:`cus_${f.tag}_${index}`,paymentMethodId:`pm_${f.tag}_${index}`,providerAccountId:`acct_${f.tag}`,termsToken:"synthetic-referral",amountCents:1001,platformFeeCents:100,providerAmountCents:901,hoaShareCents:0,currency:"usd",status:"pending"}}));
 }
 vi.stubEnv("STRIPE_TEST_PAYMENTS","1");
 return {...f,payments,credit:await first.referralCredit.findUniqueOrThrow({where:{referredUnitId:f.residents[1].unit.id}})};
}
async function succeed(f:Awaited<ReturnType<typeof fixture>>,index=1) {
 const visit=f.visits.find(v=>v.unitId===f.residents[index].unit.id)!;
 return first.$transaction(async tx=>{await tx.stripeTestPayment.update({where:{visitId:visit.id},data:{status:"succeeded",stripePaymentIntentId:`pi_${visit.id}`,stripeChargeId:`ch_${visit.id}`}});await recordReferralPaymentSuccess(tx,{kind:"visit",id:visit.id});});
}
it("keeps attribution pending until actual completed paid evidence and earns once",async()=>{
 const f=await fixture(); expect(f.credit.status).toBe("pending");
 await first.$transaction(tx=>recordReferralPaymentSuccess(tx,{kind:"visit",id:f.otherVisit.id}));
 expect((await first.referralCredit.findUniqueOrThrow({where:{id:f.credit.id}})).status).toBe("pending");
 await succeed(f); await first.$transaction(tx=>recordReferralPaymentSuccess(tx,{kind:"visit",id:f.otherVisit.id}));
 expect(await first.referralCredit.findUniqueOrThrow({where:{id:f.credit.id}})).toMatchObject({status:"earned",sourceKind:"visit",sourceId:f.otherVisit.id});
 expect(await first.referralHouseholdPayment.count({where:{unitId:f.residents[1].unit.id}})).toBe(1);
});
async function reserveOwn(f:Awaited<ReturnType<typeof fixture>>) {
 return first.$transaction(async tx=>{
  const a=await reserveReferralCredit(tx,{kind:"visit",id:f.ownVisit.id},f.residents[0].user.id,f.community.id,1001,1001);
  if(!a)throw Error("Expected earned credit reservation");
  await tx.stripeTestPayment.create({data:{visitId:f.ownVisit.id,requestId:f.requestId,agreementId:f.agreementId,communityId:f.community.id,residentUserId:f.residents[0].user.id,providerUserId:f.provider.id,unitId:f.residents[0].unit.id,customerId:`cus_${f.ownVisit.id}`,paymentMethodId:`pm_${f.ownVisit.id}`,providerAccountId:`acct_${f.tag}`,termsToken:"synthetic-referral",amountCents:1001,cashAmountCents:a.cashCents,referralCreditCents:a.creditCents,platformFeeCents:100,providerAmountCents:901,hoaShareCents:0,currency:"usd",status:"pending"}});
  return a;
 });
}
it("rejects direct SQL earning without paid household proof",async()=>{
 const f=await fixture();
 await expect(first.$executeRaw`UPDATE "ReferralCredit" SET status='earned',"sourceKind"='visit',"sourceId"=${f.otherVisit.id},"earnedAt"=now() WHERE id=${f.credit.id}`).rejects.toThrow(/first paid household/);
 await expect(first.$executeRaw`INSERT INTO "ReferralHouseholdPayment" ("unitId","communityId","payerUserId","sourceKind","sourceId") VALUES (${f.residents[1].unit.id},${f.community.id},${f.residents[1].user.id},'visit',${f.otherVisit.id})`).rejects.toThrow(/completed paid service/);
});
it("rejects legacy null-cash settlement evidence through direct SQL",async()=>{
 const f=await fixture();
 await expect(first.$executeRaw`UPDATE "StripeTestPayment" SET "creditSettledAt"=now(),"stripeTransferId"='tr_fabricated',"transferAmountCents"=901,"transferRefundedBeforeCents"=0,"transferAttemptedAt"=now() WHERE "visitId"=${f.ownVisit.id}`).rejects.toThrow(/referral_settlement_evidence/);
 expect(await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}})).toMatchObject({cashAmountCents:null,creditSettledAt:null,stripeTransferId:null,status:"pending"});
});
it("rejects legacy null-cash refund evidence through direct SQL",async()=>{
 const f=await fixture();await succeed(f,0);
 const op=await first.stripeTestRefund.create({data:{id:randomUUID(),visitId:f.ownVisit.id,actorUserId:f.admin.id,reason:"requested_by_customer",amountCents:100,refundedBeforeCents:0,cumulativeRefundCents:100,reversedBeforeCents:0,reversalCents:0,chargeId:`ch_${f.ownVisit.id}`}});
 await expect(first.$executeRaw`UPDATE "StripeTestRefund" SET "creditRefundedAt"=now() WHERE id=${op.id}`).rejects.toThrow(/referral_refund_evidence/);
 expect(await first.stripeTestRefund.findUniqueOrThrow({where:{id:op.id}})).toMatchObject({cashAmountCents:null,creditRefundedAt:null,state:"pending"});
});
it("reserves only once and preserves gross provider allocation for fully credited payment",async()=>{
 const f=await fixture(false);await succeed(f);const a=await reserveOwn(f);
 expect(a).toMatchObject({grossCents:1001,creditCents:1001,cashCents:0});
 const again=await first.$transaction(tx=>reserveReferralCredit(tx,{kind:"visit",id:f.ownVisit.id},f.residents[0].user.id,f.community.id,1001,1001));expect(again?.id).toBe(a.id);
 expect(await first.referralCreditAllocation.count({where:{applicationId:a.id}})).toBe(1);
 expect(await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}})).toMatchObject({amountCents:1001,providerAmountCents:901,referralCreditCents:1001,cashAmountCents:0});
});
it("rejects application with fabricated source despite otherwise balanced allocations",async()=>{
 const f=await fixture(false);await succeed(f);
 await expect(first.$transaction(tx=>reserveReferralCredit(tx,{kind:"visit",id:randomUUID()},f.residents[0].user.id,f.community.id,1001,1001))).rejects.toThrow(/matching payment source/);
 expect(await first.referralCreditAllocation.count({where:{creditId:f.credit.id}})).toBe(0);
});
it("rejects settlement before source payment and restores only authoritative refunds",async()=>{
 const f=await fixture(false);await succeed(f);const a=await reserveOwn(f);
 await expect(first.referralCreditApplication.update({where:{id:a.id},data:{status:"settled",settledAt:new Date()}})).rejects.toThrow(/authoritative payment/);
 await first.$transaction(async tx=>{await tx.stripeTestPayment.update({where:{visitId:f.ownVisit.id},data:{status:"succeeded",creditSettledAt:new Date(),stripeTransferId:`tr_fixture_${f.ownVisit.id}`,transferAmountCents:901,transferRefundedBeforeCents:0,transferAttemptedAt:new Date()}});await recordReferralPaymentSuccess(tx,{kind:"visit",id:f.ownVisit.id});});
 await expect(first.referralCreditApplication.update({where:{id:a.id},data:{refundedGrossCents:100,refundedCashCents:0,restoredCreditCents:100}})).rejects.toThrow();
 await first.$transaction(async tx=>{await tx.stripeTestPayment.update({where:{visitId:f.ownVisit.id},data:{status:"partially_refunded",amountRefundedCents:100}});await recordReferralPaymentRefund(tx,{kind:"visit",id:f.ownVisit.id});});
 expect(await first.referralCreditApplication.findUniqueOrThrow({where:{id:a.id}})).toMatchObject({status:"settled",refundedGrossCents:100,restoredCreditCents:100,refundedCashCents:0});
});
it("voids reward on qualifying payment refund without deleting history or creating debt",async()=>{
 const f=await fixture();await succeed(f);
 await first.$transaction(async tx=>{await tx.stripeTestPayment.update({where:{visitId:f.otherVisit.id},data:{status:"partially_refunded",amountRefundedCents:1}});await recordReferralPaymentRefund(tx,{kind:"visit",id:f.otherVisit.id});});
 expect(await first.referralCredit.findUniqueOrThrow({where:{id:f.credit.id}})).toMatchObject({status:"void",amountCents:1500});
 await expect(first.referralCredit.delete({where:{id:f.credit.id}})).rejects.toThrow(/history/);
 await expect(first.referralCredit.update({where:{id:f.credit.id},data:{status:"earned",voidedAt:null}})).rejects.toThrow(/immutable/);
});
it("handles reciprocal household attribution and simultaneous payments without unit/wallet deadlocks",async()=>{
 const f=await fixture(true,true);
 expect(await first.referralCredit.count({where:{requestId:f.requestId}})).toBe(2);
 await Promise.all([succeed(f,0),succeed(f,1)]);
 expect(await first.referralCredit.count({where:{requestId:f.requestId,status:"earned"}})).toBe(2);
 expect(await first.referralHouseholdPayment.count({where:{communityId:f.community.id}})).toBe(2);
});
it("rejects same-household and second attribution through direct SQL",async()=>{
 const f=await fixture();
 const {allocations:_,...data}=await first.referralCredit.findUniqueOrThrow({where:{id:f.credit.id},include:{allocations:true}});
 await expect(first.referralCredit.create({data:{...data,id:randomUUID(),referredUserId:data.referrerUserId,referredUnitId:data.referrerUnitId}})).rejects.toThrow();
 await expect(first.referralCredit.create({data:{...data,id:randomUUID()}})).rejects.toThrow();
 expect(await first.referralCredit.count({where:{referredUnitId:f.residents[1].unit.id}})).toBe(1);
});
it("rejects direct source snapshot rewrites and unsettled paid applications",async()=>{
 const f=await fixture(false);await succeed(f);const a=await reserveOwn(f);
 await expect(first.stripeTestPayment.update({where:{visitId:f.ownVisit.id},data:{cashAmountCents:1001,referralCreditCents:0}})).rejects.toThrow(/immutable/);
 await expect(first.stripeTestPayment.update({where:{visitId:f.ownVisit.id},data:{status:"succeeded",creditSettledAt:new Date(),stripeTransferId:`tr_fixture_${f.ownVisit.id}`,transferAmountCents:901,transferRefundedBeforeCents:0,transferAttemptedAt:new Date()}})).rejects.toThrow(/settled atomically/);
 await expect(first.referralCreditApplication.update({where:{id:a.id},data:{payerUserId:f.residents[1].user.id}})).rejects.toThrow(/immutable/);
 await expect(first.referralCreditApplication.update({where:{id:a.id},data:{status:"released"}})).rejects.toThrow(/cannot be released/);
 expect(await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}})).toMatchObject({status:"pending",creditSettledAt:null});
});
it("rolls back unmatched allocation restoration and forbids spending pending credits",async()=>{
 const f=await fixture(false);
 expect(await first.$transaction(tx=>reserveReferralCredit(tx,{kind:"visit",id:f.ownVisit.id},f.residents[0].user.id,f.community.id,1001,1001))).toBeNull();
 await succeed(f);const a=await reserveOwn(f);
 await first.$transaction(async tx=>{await tx.stripeTestPayment.update({where:{visitId:f.ownVisit.id},data:{status:"succeeded",creditSettledAt:new Date(),stripeTransferId:`tr_fixture_${f.ownVisit.id}`,transferAmountCents:901,transferRefundedBeforeCents:0,transferAttemptedAt:new Date()}});await recordReferralPaymentSuccess(tx,{kind:"visit",id:f.ownVisit.id});});
 await expect(first.referralCreditAllocation.update({where:{applicationId_creditId:{applicationId:a.id,creditId:f.credit.id}},data:{restoredCents:1}})).rejects.toThrow(/reconcile/);
 expect(await first.referralCreditAllocation.findUniqueOrThrow({where:{applicationId_creditId:{applicationId:a.id,creditId:f.credit.id}}})).toMatchObject({restoredCents:0,amountCents:1001});
});

describe("finite payment adapters with synthetic processor responses and real SQL",()=>{
 type Row=Record<string,unknown>;
 const intents=new Map<string,Row>(),charges=new Map<string,Row>(),transfers=new Map<string,Row>(),refunds=new Map<string,Row>(),reversals=new Map<string,Row>();
 const read=(map:Map<string,Row>,id:string)=>{const row=map.get(id);if(!row)throw Error("Unknown synthetic processor identity");return row};
 let providerUserId="";
 beforeEach(()=>{
  vi.resetAllMocks();for(const map of [intents,charges,transfers,refunds,reversals])map.clear();
  vi.stubEnv("STRIPE_SECRET_KEY","sk_test_fixture");vi.stubEnv("STRIPE_TEST_TRANSFERS","1");vi.stubEnv("STRIPE_TEST_REFUNDS","1");vi.stubEnv("REFERRAL_CREDIT_CENTS","1500");
  processor.balance.mockResolvedValue({livemode:false,available:[{currency:"usd",amount:100000}]});
  processor.account.mockImplementation(async(id:string)=>({id,metadata:{bundleenProviderUserId:providerUserId},payouts_enabled:true,capabilities:{transfers:"active"}}));
  processor.createIntent.mockImplementation(async(data:Row)=>{const row={...data,id:`pi_${randomUUID()}`,livemode:false,status:"requires_confirmation"};intents.set(row.id,row);return row});
  processor.retrieveIntent.mockImplementation(async(id:string)=>read(intents,id));
  processor.confirmIntent.mockImplementation(async(id:string)=>{const p=read(intents,id),chargeId=`ch_${randomUUID()}`;charges.set(chargeId,{id:chargeId,livemode:false,paid:true,disputed:false,amount:p.amount,amount_captured:p.amount,amount_refunded:0,currency:p.currency,customer:p.customer,payment_intent:id});const result={...p,status:"succeeded",latest_charge:chargeId};intents.set(id,result);return result});
  processor.charge.mockImplementation(async(id:string)=>read(charges,id));
  processor.createTransfer.mockImplementation(async(data:Row)=>{const row={...data,id:`tr_${randomUUID()}`,livemode:false,source_transaction:data.source_transaction??null,amount_reversed:0};transfers.set(row.id,row);return row});
  processor.listTransfers.mockImplementation(async(data:Row)=>({data:[...transfers.values()].filter(t=>t.transfer_group===data.transfer_group),has_more:false}));
  processor.retrieveTransfer.mockImplementation(async(id:string)=>read(transfers,id));
  processor.listRefunds.mockImplementation(async(data:Row)=>({data:[...refunds.values()].filter(r=>r.charge===data.charge),has_more:false}));
  processor.createRefund.mockImplementation(async(data:Row)=>{const charge=read(charges,String(data.charge));const row={...data,id:`re_${randomUUID()}`,status:"succeeded",currency:charge.currency,payment_intent:charge.payment_intent};refunds.set(row.id,row);charge.amount_refunded=Number(charge.amount_refunded)+Number(data.amount);return row});
  processor.retrieveRefund.mockImplementation(async(id:string)=>read(refunds,id));
  processor.listReversals.mockImplementation(async(id:string)=>({data:[...reversals.values()].filter(r=>r.transfer===id),has_more:false}));
  processor.createReversal.mockImplementation(async(id:string,data:Row)=>{const transfer=read(transfers,id);const row={...data,id:`trr_${randomUUID()}`,transfer:id,currency:transfer.currency};reversals.set(row.id,row);transfer.amount_reversed=Number(transfer.amount_reversed)+Number(data.amount);return row});
  processor.retrieveReversal.mockImplementation(async(_id:string,id:string)=>read(reversals,id));
 });
 async function ready(reward=1500,reciprocal=false){vi.stubEnv("REFERRAL_CREDIT_CENTS",String(reward));const f=await fixture(false,reciprocal,true);providerUserId=f.provider.id;await succeed(f);return f;}
 it("caps credits at the fee and pays the full provider price once",async()=>{
  const f=await ready();await chargeStripeTestVisit(f.ownVisit.id);await transferStripeTestPayment(f.ownVisit.id);await chargeStripeTestVisit(f.ownVisit.id);await transferStripeTestPayment(f.ownVisit.id);
  const p=await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}});
  expect(p).toMatchObject({amountCents:1201,cashAmountCents:1001,referralCreditCents:200,status:"succeeded",providerAmountCents:1001});expect(p.stripePaymentIntentId).toBeTruthy();
  expect(processor.createIntent).toHaveBeenCalledOnce();expect(processor.confirmIntent).toHaveBeenCalledOnce();expect(processor.createTransfer).toHaveBeenCalledOnce();
  expect(processor.createTransfer.mock.calls[0][0]).toMatchObject({amount:1001,destination:`acct_${f.tag}`});expect(processor.createTransfer.mock.calls[0][0]).not.toHaveProperty("source_transaction");
 });
 it("charges only cash, preserves provider entitlement and does not repeat either operation",async()=>{
  const f=await ready(500);await chargeStripeTestVisit(f.ownVisit.id);await transferStripeTestPayment(f.ownVisit.id);await chargeStripeTestVisit(f.ownVisit.id);await transferStripeTestPayment(f.ownVisit.id);
  expect(await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}})).toMatchObject({amountCents:1201,cashAmountCents:1001,referralCreditCents:200,status:"succeeded",providerAmountCents:1001});
  expect(processor.createIntent).toHaveBeenCalledOnce();expect(processor.createIntent.mock.calls[0][0]).toMatchObject({amount:1001});expect(processor.confirmIntent).toHaveBeenCalledOnce();expect(processor.createTransfer).toHaveBeenCalledOnce();expect(processor.createTransfer.mock.calls[0][0]).toMatchObject({amount:1001});expect(processor.createTransfer.mock.calls[0][0]).not.toHaveProperty("source_transaction");
 });
 it("refunds cash plus fee credit and reverses the provider transfer once",async()=>{
  const f=await ready();await chargeStripeTestVisit(f.ownVisit.id);await transferStripeTestPayment(f.ownVisit.id);const op=await requestStripeTestRefund(f.admin.id,f.ownVisit.id,{id:randomUUID(),amountCents:1201,reason:"requested_by_customer"});
  expect(op).toMatchObject({cashAmountCents:1001,creditAmountCents:200,reversalCents:1001});await processStripeTestRefund(op.id);await processStripeTestRefund(op.id);
  expect(processor.createRefund).toHaveBeenCalledOnce();expect(processor.createReversal).toHaveBeenCalledOnce();expect(await first.stripeTestRefund.findUniqueOrThrow({where:{id:op.id}})).toMatchObject({state:"succeeded"});
  expect(await first.referralCreditApplication.findUniqueOrThrow({where:{sourceKind_sourceId:{sourceKind:"visit",sourceId:f.ownVisit.id}}})).toMatchObject({refundedGrossCents:1201,restoredCreditCents:200,refundedCashCents:1001});
 });
 it("splits cumulative partial then full refunds into exact cash and credit with unchanged gross reversal",async()=>{
  const f=await ready(500);await chargeStripeTestVisit(f.ownVisit.id);await transferStripeTestPayment(f.ownVisit.id);
  const one=await requestStripeTestRefund(f.admin.id,f.ownVisit.id,{id:randomUUID(),amountCents:333,reason:"requested_by_customer"});expect(one).toMatchObject({cashAmountCents:278,creditAmountCents:55});await processStripeTestRefund(one.id);
  const recognized=await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}});
  expect(await referralPaymentChargeHold({charges:{retrieve:processor.charge}} as never,await processor.retrieveIntent(recognized.stripePaymentIntentId!),recognized)).toBeNull();
  const two=await requestStripeTestRefund(f.admin.id,f.ownVisit.id,{id:randomUUID(),amountCents:868,reason:"requested_by_customer"});expect(two).toMatchObject({cashAmountCents:723,creditAmountCents:145});await processStripeTestRefund(two.id);await processStripeTestRefund(two.id);
  expect(processor.createRefund.mock.calls.map(c=>c[0].amount)).toEqual([278,723]);expect(processor.createReversal.mock.calls.reduce((n,c)=>n+c[1].amount,0)).toBe(1001);
  expect(await first.referralCreditApplication.findUniqueOrThrow({where:{sourceKind_sourceId:{sourceKind:"visit",sourceId:f.ownVisit.id}}})).toMatchObject({refundedGrossCents:1201,restoredCreditCents:200,refundedCashCents:1001});
 });
 it("holds provider transfer when platform funding is insufficient",async()=>{
  const f=await ready();processor.balance.mockResolvedValue({livemode:false,available:[{currency:"usd",amount:900}]});await chargeStripeTestVisit(f.ownVisit.id);await expect(transferStripeTestPayment(f.ownVisit.id)).rejects.toThrow(/funding is pending/);
  expect(processor.createIntent).toHaveBeenCalledOnce();expect(processor.createTransfer).not.toHaveBeenCalled();expect(await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}})).toMatchObject({status:"succeeded",creditSettledAt:null,stripeTransferId:null});
 });
 it("recovers a lost transfer response without creating a second provider transfer",async()=>{
  const f=await ready();const normal=processor.createTransfer.getMockImplementation()!;
  processor.createTransfer.mockImplementationOnce(async(...args:unknown[])=>{await normal(...args);throw Error("Synthetic response lost")});
  await chargeStripeTestVisit(f.ownVisit.id);await expect(transferStripeTestPayment(f.ownVisit.id)).rejects.toThrow("Synthetic response lost");
  expect(await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}})).toMatchObject({status:"succeeded",stripeTransferId:null,creditSettledAt:null});
  await transferStripeTestPayment(f.ownVisit.id);expect(processor.createTransfer).toHaveBeenCalledOnce();
  expect(await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}})).toMatchObject({status:"succeeded"});
 });
 it("does not revive a voided reward when the already-credited service is refunded",async()=>{
  const f=await ready();await chargeStripeTestVisit(f.ownVisit.id);
  await first.$transaction(async tx=>{await tx.stripeTestPayment.update({where:{visitId:f.otherVisit.id},data:{status:"partially_refunded",amountRefundedCents:1}});await recordReferralPaymentRefund(tx,{kind:"visit",id:f.otherVisit.id});});
  const op=await requestStripeTestRefund(f.admin.id,f.ownVisit.id,{id:randomUUID(),amountCents:1201,reason:"requested_by_customer"});await processStripeTestRefund(op.id);
  expect(await first.referralCredit.findUniqueOrThrow({where:{id:f.credit.id}})).toMatchObject({status:"void"});expect(await getNeighborCreditSummary(f.residents[0].user.id)).toMatchObject({availableCents:0,earnedCents:0});
 });

 async function recurringReady(reward=1500, monthly=false,reciprocal=false){
  const f=await ready(reward,reciprocal);vi.stubEnv("RECURRING_PLANS","1");vi.stubEnv("RECURRING_TEST_PAYMENTS","1");
  await first.user.update({where:{id:f.manager.id},data:{isVerified:true}});
  await first.hoaProfile.update({where:{communityId:f.community.id},data:{timezone:"America/Chicago"}});
  const anchorDate=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()),planId=randomUUID();
  await proposeRecurringPlan(f.manager.id,{id:planId,agreementId:f.agreementId,monthlyPriceCents:monthly?10001:1001,billingMode:monthly?"monthly":"per_visit",anchorDate,cadenceDays:monthly?7:31});
  const plan=await first.recurringPlan.findUniqueOrThrow({where:{id:planId}});await acceptRecurringPlan(f.provider.id,planId,plan.termsToken);
  const payer=f.residents[0].user,offer=await getRecurringOffer(payer.id,planId),membership=await first.communityMembership.findFirstOrThrow({where:{userId:payer.id,communityId:f.community.id}});
  const sub=await first.recurringSubscription.create({data:{id:randomUUID(),planId,payerUserId:payer.id,unitId:membership.unitId!,membershipId:membership.id,startDate:offer.startDate,monthlyCapCents:offer.monthlyCapCents,currency:"usd",termsVersion:offer.termsVersion,termsToken:offer.termsToken,receiptEmail:payer.email}});
  await first.recurringSubscription.update({where:{id:sub.id},data:{status:"active",customerId:`cus_${payer.id}`,paymentMethodId:`pm_${payer.id}`,setupIntentId:`seti_recurring_${sub.id}`,cardVerifiedAt:new Date()}});
  if(monthly){
   // Explicit historical bootstrap only: does not prove past enrollment via public domain APIs.
   // Transactional table locks prevent any observer seeing disabled guards; errors roll back DDL.
   await first.$transaction(async tx=>{
    const identity=await tx.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`;
    if(identity[0]?.name!=="referral_test_v2")throw Error("Historical fixture requires owned disposable database");
    await tx.$executeRawUnsafe('ALTER TABLE "RecurringPlan" DISABLE TRIGGER "RecurringPlan_guard"');
    await tx.$executeRawUnsafe('ALTER TABLE "RecurringSubscription" DISABLE TRIGGER "RecurringSubscription_guard"');
    const historical="2025-01-01",hash=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
    const token=hash({id:planId,agreementId:f.agreementId,monthlyPriceCents:10001,billingMode:"monthly",anchorDate:historical,cadenceDays:7,requestId:f.requestId,communityId:f.community.id,providerUserId:f.provider.id,scope:plan.scope,timezone:plan.timezone,currency:"usd",requiresAfterPhoto:false,termsVersion:offer.termsVersion});
    await tx.recurringPlan.update({where:{id:planId},data:{anchorDate:historical,termsToken:token}});
    await tx.recurringSubscription.update({where:{id:sub.id},data:{startDate:historical,termsToken:recurringConsentToken(token,payer.id,membership.id,membership.unitId!,historical,10001)}});
    await tx.$executeRawUnsafe('ALTER TABLE "RecurringSubscription" ENABLE TRIGGER "RecurringSubscription_guard"');
    await tx.$executeRawUnsafe('ALTER TABLE "RecurringPlan" ENABLE TRIGGER "RecurringPlan_guard"');
   });
   vi.stubEnv("HOA_REVENUE_SHARE","1");await setHoaShareRate(f.admin.id,f.community.id,200);
   const monthlyVisits=[];
   for(const [index,day] of ["01","08","15","22","29"].entries()){
    const date=`2025-01-${day}`,occurrence=await first.serviceOccurrence.create({data:{agreementId:f.agreementId,sequence:100+index,serviceDate:new Date(date+"T18:00:00Z"),recurringPlanId:planId,recurringLocalDate:date}});
    const visit=await first.serviceVisit.create({data:{occurrenceId:occurrence.id,unitId:membership.unitId!,billingPayerUserId:payer.id,allocatedVisitCents:index===0?2001:2000,requiresAfterPhoto:false,recurringSubscriptionId:sub.id,recurringMonth:"2025-01"}});
    await saveDayPlan(f.provider.id,occurrence.id,{publish:true,stops:[{visitId:visit.id,stopRank:1,windowStart:"10:00",windowEnd:"11:00"}]});
    await updateVisitStatus(f.provider.id,visit.id,{status:index===0||index===2?"completed":"skipped",completionNote:index===0||index===2?null:"Fixture skipped service"});monthlyVisits.push(visit);
   }
   const bill=await sealRecurringMonth(planId,sub.id,"2025-01");
   return {...f,recurringVisit:monthlyVisits[0],monthlyVisits,bill};
  }
  const occurrence=await first.serviceOccurrence.create({data:{agreementId:f.agreementId,sequence:100,serviceDate:new Date(anchorDate+"T18:00:00Z"),recurringPlanId:planId,recurringLocalDate:anchorDate}});
  const visit=await first.serviceVisit.create({data:{occurrenceId:occurrence.id,unitId:membership.unitId!,billingPayerUserId:payer.id,allocatedVisitCents:1001,requiresAfterPhoto:false,recurringSubscriptionId:sub.id,recurringMonth:anchorDate.slice(0,7)}});
  await saveDayPlan(f.provider.id,occurrence.id,{publish:true,stops:[{visitId:visit.id,stopRank:1,windowStart:"10:00",windowEnd:"11:00"}]});
  await updateVisitStatus(f.provider.id,visit.id,{status:"completed",completionNote:null});
  return {...f,recurringVisit:visit};
 }
 it("settles and refunds a recurring visit with credits capped at the fee",async()=>{
  const f=await recurringReady();await chargeRecurringSource({visitId:f.recurringVisit.id});await chargeRecurringSource({visitId:f.recurringVisit.id});
  const charge=await first.recurringCharge.findUniqueOrThrow({where:{sourceVisitId:f.recurringVisit.id}});
  expect(charge).toMatchObject({amountCents:1201,cashAmountCents:1001,referralCreditCents:200,status:"succeeded",providerAmountCents:1001});
  expect(processor.createIntent).toHaveBeenCalledOnce();await transferRecurringCharge(charge.id);expect(processor.createTransfer).toHaveBeenCalledOnce();
  const op=await requestRecurringRefund(f.admin.id,f.recurringVisit.id,{id:randomUUID(),amountCents:1201,reason:"requested_by_customer"});await processRecurringRefund(op.id);await processRecurringRefund(op.id);
  expect(processor.createRefund).toHaveBeenCalledOnce();expect(processor.createReversal).toHaveBeenCalledOnce();
  expect(await first.referralCreditApplication.findUniqueOrThrow({where:{sourceKind_sourceId:{sourceKind:"recurring",sourceId:charge.id}}})).toMatchObject({restoredCreditCents:200,refundedCashCents:1001});
 });
 it("preserves recurring provider allocation and cumulative cash-credit refunds under retries",async()=>{
  const f=await recurringReady(500);await chargeRecurringSource({visitId:f.recurringVisit.id});
  const charge=await first.recurringCharge.findUniqueOrThrow({where:{sourceVisitId:f.recurringVisit.id}});await transferRecurringCharge(charge.id);await chargeRecurringSource({visitId:f.recurringVisit.id});await transferRecurringCharge(charge.id);
  expect(charge).toMatchObject({amountCents:1201,cashAmountCents:1001,referralCreditCents:200,providerAmountCents:1001});expect(processor.createIntent).toHaveBeenCalledOnce();expect(processor.createTransfer).toHaveBeenCalledOnce();
  for(const amountCents of [333,868]){const op=await requestRecurringRefund(f.admin.id,f.recurringVisit.id,{id:randomUUID(),amountCents,reason:"requested_by_customer"});await processRecurringRefund(op.id);await processRecurringRefund(op.id);}
  expect(processor.createRefund.mock.calls.map(c=>c[0].amount)).toEqual([278,723]);expect(processor.createReversal.mock.calls.reduce((n,c)=>n+c[1].amount,0)).toBe(1001);
  expect(await first.referralCreditApplication.findUniqueOrThrow({where:{sourceKind_sourceId:{sourceKind:"recurring",sourceId:charge.id}}})).toMatchObject({restoredCreditCents:200,refundedCashCents:1001,refundedGrossCents:1201});
 });

 it("bills completed monthly lines only and refunds mixed credit without changing provider or HOA shares",async()=>{
  const f=await recurringReady(1500,true);if(!("bill" in f))throw Error("Monthly fixture required");
  expect(f.bill.amountCents).toBe(4001);expect(await first.recurringBillLine.count({where:{billId:f.bill.id,amountCents:0}})).toBe(3);
  await chargeRecurringSource({monthlyBillId:f.bill.id});const charge=await first.recurringCharge.findUniqueOrThrow({where:{monthlyBillId:f.bill.id}});
  await transferRecurringCharge(charge.id);await chargeRecurringSource({monthlyBillId:f.bill.id});await transferRecurringCharge(charge.id);
  expect(charge).toMatchObject({amountCents:4401,cashAmountCents:4001,referralCreditCents:400,providerAmountCents:4001,hoaShareCents:88});expect(processor.createIntent).toHaveBeenCalledOnce();expect(processor.createTransfer).toHaveBeenCalledOnce();
  for(const [visit,amountCents] of [[f.monthlyVisits[0],2201],[f.monthlyVisits[2],2200]] as const){const op=await requestRecurringRefund(f.admin.id,visit.id,{id:randomUUID(),amountCents,reason:"requested_by_customer"});await processRecurringRefund(op.id);await processRecurringRefund(op.id);}
  expect(processor.createRefund.mock.calls.reduce((n,c)=>n+c[0].amount,0)).toBe(4001);expect(processor.createReversal.mock.calls.reduce((n,c)=>n+c[1].amount,0)).toBe(4001);
  expect(await first.referralCreditApplication.findUniqueOrThrow({where:{sourceKind_sourceId:{sourceKind:"recurring",sourceId:charge.id}}})).toMatchObject({restoredCreditCents:400,refundedCashCents:4001,refundedGrossCents:4401});
  expect(await first.recurringCharge.findUniqueOrThrow({where:{id:charge.id}})).toMatchObject({status:"refunded"});
  expect((await first.recurringChargeRefund.aggregate({where:{chargeId:charge.id,status:"succeeded"},_sum:{hoaDebitCents:true}}))._sum.hoaDebitCents).toBe(88);
 });

 for(const kind of ["visit","recurring"] as const)for(const held of ["disputed","refunded"] as const){
  it(`does not earn from ${kind} succeeded processor state with an unknown ${held} charge`,async()=>{
   const f=kind==="visit"?await ready(500,true):await recurringReady(500,false,true);
   const normalRetrieve=processor.retrieveIntent.getMockImplementation()!,normalCharge=processor.charge.getMockImplementation()!;
   processor.retrieveIntent.mockImplementation(async(...args:unknown[])=>{const intent=await normalRetrieve(...args);return intent.status==="succeeded"?intent:processor.confirmIntent(intent.id)});
   processor.charge.mockImplementation(async(...args:unknown[])=>({...await normalCharge(...args),...(held==="disputed"?{disputed:true}:{amount_refunded:1})}));
   if(kind==="visit")await chargeStripeTestVisit(f.ownVisit.id);
   else {if(!("recurringVisit" in f))throw Error("Recurring fixture required");await chargeRecurringSource({visitId:(f as Awaited<ReturnType<typeof recurringReady>>).recurringVisit.id});}
   expect(await first.referralCredit.findUniqueOrThrow({where:{referredUnitId:f.residents[0].unit.id}})).toMatchObject({status:"pending",earnedAt:null});
   const p=kind==="visit"?await first.stripeTestPayment.findUniqueOrThrow({where:{visitId:f.ownVisit.id}}):await first.recurringCharge.findUniqueOrThrow({where:{sourceVisitId:(f as Awaited<ReturnType<typeof recurringReady>>).recurringVisit.id}});
   expect(p).toMatchObject({status:kind==="recurring"&&held==="disputed"?"disputed":"succeeded",reconciliationHoldReason:held==="disputed"?"processor_dispute":"unreconciled_refund_balance"});
  });
 }

});
