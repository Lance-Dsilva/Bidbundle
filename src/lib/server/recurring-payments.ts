import "server-only";
import { chargeSellers } from "@/lib/server/provider-seller";
import { isStripeSecretKeyForMode, stripeLivemode, stripeMode } from "@/lib/server/stripe-mode";
import { accountField, customerField, payoutField, requireStripeRecordMode } from "@/lib/server/stripe-provenance";
import { recurringMoneyEnabled } from "@/lib/server/recurring-mode";
import Stripe from "stripe";
import { referralPaymentChargeHold } from "@/lib/server/referral-payment-evidence";
import { randomUUID } from "node:crypto";
import { paymentCashCents } from "@/lib/referral-credit-amounts";
import { reserveReferralCredit, recordReferralPaymentSuccess } from "@/lib/server/referral-credits";
import type { Prisma, RecurringCharge, RecurringSubscription } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { recurringLineRefundBalance } from "@/lib/recurring-financial-amounts";
import { recurringChargeLines, recurringMonthlyMaximumWithFee } from "@/lib/fee-on-top-amounts";
import { chargeFeeConfig, withFeeReview } from "@/lib/server/charge-fee-config";
import { subscriptionConsentToken } from "@/lib/server/recurring-plans";

function enabled() {
  if (!recurringMoneyEnabled()) throw new HoaWorkflowError("Recurring payments are unavailable.",503);
}
/** Bills the card that last paid a declined bill, if the resident agreed to that. The database checks it again. */
async function useReplacementCard(tx: Prisma.TransactionClient, sub: RecurringSubscription) {
  const paid = await tx.recurringCharge.findMany({where:{subscriptionId:sub.id,paidAt:{not:null}},select:{id:true}});
  if (!paid.length) return sub;
  const card = await tx.recurringChargeRecovery.findFirst({where:{chargeId:{in:paid.map(c=>c.id)},payerUserId:sub.payerUserId,useForLater:true},orderBy:{acceptedAt:"desc"}});
  if (!card || card.setupIntentId===sub.setupIntentId) return sub;
  // An attempt declined before the one that paid is not the card to keep.
  if (await tx.recurringChargeRecovery.findFirst({where:{chargeId:card.chargeId,sequence:{gt:card.sequence}}})) return sub;
  return tx.recurringSubscription.update({where:{id:sub.id},data:{paymentMethodId:card.paymentMethodId,setupIntentId:card.setupIntentId}});
}
/** Immutable source reservation only: no processor calls and no dispatch until SQL gates exist. */
export async function prepareRecurringCharge(source: { monthlyBillId: string } | { visitId: string }) {
  enabled();
  return db.$transaction(async tx => {
    const bill = "monthlyBillId" in source ? await tx.recurringMonthlyBill.findUnique({where:{id:source.monthlyBillId}}) : null;
    const sourceVisit = "visitId" in source ? await tx.serviceVisit.findUnique({where:{id:source.visitId}}) : null;
    const subscriptionId = bill?.subscriptionId ?? sourceVisit?.recurringSubscriptionId;
    if (!subscriptionId) throw new HoaWorkflowError("Recurring billing source not found.",404);
    const initialSub = await tx.recurringSubscription.findUniqueOrThrow({where:{id:subscriptionId}});
    const initialPlan = await tx.recurringPlan.findUniqueOrThrow({where:{id:initialSub.planId}});
    const billLines = bill ? await tx.recurringBillLine.findMany({where:{billId:bill.id,amountCents:{gt:0}},orderBy:{visitId:"asc"}}) : null;
    const visitIds = billLines?.map(l=>l.visitId) ?? [sourceVisit!.id];
    if (!visitIds.length) throw new HoaWorkflowError("No completed billable service exists.",409);
    // Completion and quality claims already lock Visit before Agreement.
    for (const id of visitIds) await tx.$queryRaw`SELECT "id" FROM "ServiceVisit" WHERE "id"=${id} FOR UPDATE`;

    await tx.$queryRaw`SELECT "id" FROM "ServiceAgreement" WHERE "id"=${initialPlan.agreementId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "RecurringPlan" WHERE "id"=${initialPlan.id} FOR UPDATE`;
    const plan = await tx.recurringPlan.findUniqueOrThrow({where:{id:initialPlan.id}});
    requireStripeRecordMode(plan);
    let sub = await tx.recurringSubscription.findUniqueOrThrow({where:{id:subscriptionId}});
    const where = "monthlyBillId" in source ? {monthlyBillId:source.monthlyBillId} : {sourceVisitId:source.visitId};
    const existing = await tx.recurringCharge.findUnique({where});
    if (existing) return existing;
    sub = await useReplacementCard(tx,sub);
    if (!plan.acceptedAt || !sub.customerId || !sub.paymentMethodId || !sub.cardVerifiedAt ||
        (bill ? plan.billingMode !== "monthly" : plan.billingMode !== "per_visit")) throw new HoaWorkflowError("Recurring payment authorization is incomplete.",409);
    const visits = await tx.serviceVisit.findMany({where:{id:{in:visitIds}},include:{occurrence:true},orderBy:{id:"asc"}});
    if (visits.length !== visitIds.length || visits.some(v=>v.recurringSubscriptionId!==sub.id || v.unitId!==sub.unitId || v.billingPayerUserId!==sub.payerUserId || v.redoOfVisitId || v.status!=="completed" || !v.completedAt || sub.acceptedAt>v.completedAt || sub.cardVerifiedAt!>v.completedAt || v.occurrence.recurringPlanId!==plan.id || v.occurrence.agreementId!==plan.agreementId || !v.allocatedVisitCents || (bill && (v.recurringMonth!==bill.month || billLines!.find(l=>l.visitId===v.id)?.amountCents!==v.allocatedVisitCents)))) throw new HoaWorkflowError("Completed service does not match recurring authorization.",409);
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id"=${sub.payerUserId} FOR SHARE`;
    const payer=await tx.user.findUniqueOrThrow({where:{id:sub.payerUserId}});
    if (!payer.isVerified || payer[customerField()]!==sub.customerId) throw new HoaWorkflowError("Original payer customer requires review.",409);
    await tx.$queryRaw`SELECT "userId" FROM "ProviderProfile" WHERE "userId"=${plan.providerUserId} FOR SHARE`;
    const provider=await tx.providerProfile.findUnique({where:{userId:plan.providerUserId}});
    if (provider?.accountStatus!=="active" || provider[payoutField()]!=="active" || !provider[accountField()]) throw new HoaWorkflowError("Provider payouts must be active.",409);
    await tx.$queryRaw`SELECT "id" FROM "Community" WHERE "id"=${plan.communityId} FOR UPDATE`;
    const community=await tx.community.findUniqueOrThrow({where:{id:plan.communityId}});
    // Same rule as one-time payments: live charges never carry an HOA share.
    if (stripeLivemode() && community.hoaRevenueShareBps!==0) throw new HoaWorkflowError("HOA revenue sharing is not available for live payments.",409);
    // Fee on top (#137): the resident pays the sealed provider total plus one
    // Bundleen fee for the charge, spread across its visit lines.
    const feeConfig=chargeFeeConfig();
    if (sub.termsToken!==subscriptionConsentToken(plan.termsToken,sub)) throw new HoaWorkflowError("Recurring terms changed. The resident must accept the current terms.",409);
    const amounts=withFeeReview(()=>recurringChargeLines(visits.map(v=>v.allocatedVisitCents!),feeConfig,community.hoaRevenueShareBps));
    const lines=visits.map((v,i)=>({visitId:v.id,localDate:v.occurrence.recurringLocalDate!,...amounts[i]}));
    const sum=(field:"grossCents"|"feeCents"|"providerCents"|"hoaCents")=>lines.reduce((n,l)=>n+l[field],0);
    if (bill && sum("providerCents")!==bill.amountCents) throw new HoaWorkflowError("Sealed monthly total changed.",409);
    // Never charge more in a month than the all-in maximum the resident accepted.
    const localMonth=bill?.month??visits[0].recurringMonth!;
    const earlier=(await tx.recurringCharge.findMany({where:{subscriptionId:sub.id,localMonth},select:{amountCents:true}}))??[];
    if (earlier.reduce((n:number,c:{amountCents:number})=>n+c.amountCents,0)+sum("grossCents")>recurringMonthlyMaximumWithFee({monthlyPriceCents:sub.monthlyCapCents,billingMode:plan.billingMode,cadenceDays:plan.cadenceDays},feeConfig)) throw new HoaWorkflowError("This month's charges would exceed the accepted monthly maximum. Billing review required.",409);
    const chargeId=randomUUID();
    // Referral credit may only reduce Bundleen's fee, never the provider's price.
    const credit=!stripeLivemode()&&sum("grossCents")>=50?await reserveReferralCredit(tx,{kind:"recurring",id:chargeId},sub.payerUserId,plan.communityId,sum("grossCents"),sum("feeCents")):null;
    const charge=await tx.recurringCharge.create({data:{id:chargeId,...(credit?{cashAmountCents:credit.cashCents,referralCreditCents:credit.creditCents}:{}),monthlyBillId:bill?.id??null,sourceVisitId:bill?null:sourceVisit!.id,planId:plan.id,subscriptionId:sub.id,agreementId:plan.agreementId,communityId:plan.communityId,payerUserId:sub.payerUserId,providerUserId:plan.providerUserId,unitId:sub.unitId,localMonth:bill?.month??visits[0].recurringMonth!,customerId:sub.customerId,paymentMethodId:sub.paymentMethodId,receiptEmail:sub.receiptEmail,providerAccountId:provider[accountField()]!,termsToken:sub.termsToken,currency:plan.currency,amountCents:sum("grossCents"),platformFeeCents:sum("feeCents"),providerAmountCents:sum("providerCents"),hoaShareCents:sum("hoaCents"),feeBps:feeConfig.feeBps,hoaBps:community.hoaRevenueShareBps,reconciliationHoldReason:sum("grossCents")<50?"below_minimum":null}});
    await tx.recurringChargeLine.createMany({data:lines.map(({grossCents,feeCents,providerCents,hoaCents,visitId,localDate})=>({chargeId:charge.id,visitId,localDate,grossCents,feeCents,providerCents,hoaCents}))});
    return charge;
  });
}

export async function getRecurringPaymentHistory(actor: string, planId: string) {
  enabled();
  const user=await db.user.findUnique({where:{id:actor}});
  if (!user?.isVerified) throw new HoaWorkflowError("Sign in with a verified account.",403);
  const plan=await db.recurringPlan.findUnique({where:{id:planId}});
  if (!plan || (plan.providerUserId!==actor && !await db.recurringSubscription.findFirst({where:{planId,payerUserId:actor}}))) throw new HoaWorkflowError("Plan not found.",404);
  const provider=user.role==="provider"&&plan.providerUserId===actor;
  const charges=await db.recurringCharge.findMany({where:{planId,stripeMode:stripeMode(),...(provider?{providerUserId:actor}:{payerUserId:actor})},orderBy:{createdAt:"desc"},take:100});
  const sellers=await chargeSellers(db,charges);
  // The provider bills several homes for the same month, so each bill names its home.
  const homes=provider?await db.communityUnit.findMany({where:{id:{in:charges.map(c=>c.unitId)}},select:{id:true,label:true}}):[];
  return Promise.all(charges.map(async c=>{
    const lines=await db.recurringChargeLine.findMany({where:{chargeId:c.id},orderBy:{localDate:"asc"}});
    const providerNetCents=provider?lines.reduce((sum,l)=>sum+recurringLineRefundBalance(l,l.refundedCents).providerRemainingCents,0):null;
    return {id:c.id,planId:c.planId,sellerName:sellers.get(c.id)!,sourceKind:c.monthlyBillId?"monthly" as const:"per_visit" as const,localMonth:c.localMonth,homeLabel:homes.find(h=>h.id===c.unitId)?.label,status:c.status,amountCents:c.amountCents,feeCents:c.platformFeeCents,cashAmountCents:paymentCashCents(c),referralCreditCents:c.referralCreditCents,currency:c.currency,refundedCents:c.refundedCents,providerNetCents,providerAdvanced:provider&&!!c.providerAdvancedAt&&!!c.stripeTransferId&&!c.paidAt,receiptAvailable:c.payerUserId===actor&&!!c.stripeChargeId,holdReason:c.reconciliationHoldReason?"billing_review":null,canRecover:c.payerUserId===actor&&recurringMoneyEnabled()&&["failed","requires_action"].includes(c.status)&&!c.paidAt&&c.refundedCents===0&&!c.reconciliationHoldReason,lines:lines.map(l=>({visitId:l.visitId,localDate:l.localDate,grossCents:l.grossCents,refundedCents:l.refundedCents}))};
  }));
}

/** Named for its first use; returns a client for the configured Stripe mode. */
export function recurringTestClient() {
  enabled();
  const key=process.env.STRIPE_SECRET_KEY;
  if (!isStripeSecretKeyForMode(key)) throw new HoaWorkflowError("Recurring payments are unavailable.",503);
  return new Stripe(key,{timeout:8000,maxNetworkRetries:0});
}
export function recurringIntentMatches(intent: Stripe.PaymentIntent, charge: RecurringCharge, methods: string[] = []) {
  if ((charge.stripePaymentIntentId && intent.id!==charge.stripePaymentIntentId) || intent.livemode!==stripeLivemode() || intent.amount!==paymentCashCents(charge) || intent.currency!==charge.currency || intent.customer!==charge.customerId || intent.receipt_email!==charge.receiptEmail || intent.metadata.bundleenRecurringChargeId!==charge.id || (intent.payment_method!==charge.paymentMethodId && !methods.includes(String(intent.payment_method)) && !(intent.payment_method===null && intent.status==="requires_payment_method"))) throw new HoaWorkflowError("Recurring processor identity mismatch.",409);
}
export async function lockRecurringCharge(tx: Prisma.TransactionClient,id:string) {
  // Every subsequent financial path takes constituent visits before charge.
  const lines=await tx.recurringChargeLine.findMany({where:{chargeId:id},orderBy:{visitId:"asc"}});
  for(const line of lines) await tx.$queryRaw`SELECT "id" FROM "ServiceVisit" WHERE "id"=${line.visitId} FOR UPDATE`;
  await tx.$queryRaw`SELECT "id" FROM "RecurringCharge" WHERE "id"=${id} FOR UPDATE`;
  const charge=await tx.recurringCharge.findUniqueOrThrow({where:{id}});
  requireStripeRecordMode(charge);
  return charge;
}
function remoteStatus(intent:Stripe.PaymentIntent) {
  return intent.status==="succeeded"?"succeeded":intent.status==="requires_action"?"requires_action":intent.status==="requires_payment_method"?"failed":intent.status==="canceled"?"canceled":"processing";
}
export async function recordRecurringIntent(tx:Prisma.TransactionClient,charge:RecurringCharge,intent:Stripe.PaymentIntent) {
  const recoveries=await tx.recurringChargeRecovery.findMany({where:{chargeId:charge.id}});
  recurringIntentMatches(intent,charge,recoveries.map(r=>r.paymentMethodId));
  const hold=intent.status==="succeeded"?await referralPaymentChargeHold(recurringTestClient(),intent,charge):null;
  // A declined attempt has its own Stripe charge. Keep only the one that was paid,
  // because the stored identity is final and a later card makes a new charge.
  const updated=await tx.recurringCharge.update({where:{id:charge.id},data:{...(hold?{reconciliationHoldReason:hold}:{}),status:charge.status==="disputed"||charge.reconciliationHoldReason==="processor_dispute"?"disputed":charge.refundedCents===charge.amountCents?"refunded":charge.refundedCents>0?"partially_refunded":remoteStatus(intent),...(intent.status==="succeeded"?{stripeChargeId:typeof intent.latest_charge==="string"?intent.latest_charge:intent.latest_charge?.id??null}:{}),failureCode:intent.status==="requires_payment_method"?"payment_failed":null,...(!charge.firstFailedAt&&["requires_payment_method","requires_action"].includes(intent.status)?{firstFailedAt:new Date()}:{}),...(intent.status==="succeeded"&&!charge.paidAt?{paidAt:new Date()}: {})}});
  if(updated.status==="succeeded")await recordReferralPaymentSuccess(tx,{kind:"recurring",id:charge.id});
  return updated;
}
/**
 * The jobs run once a day, so a retry comes after Stripe may have forgotten the
 * idempotency key. Look for the earlier attempt by our own metadata first. An
 * intent moves no money until it is confirmed, and only the stored one is.
 */
async function earlierIntent(stripe:Stripe,charge:RecurringCharge) {
  if(!charge.createAttemptedAt || Date.now()-charge.createAttemptedAt.getTime()<=23*60*60*1000)return null;
  const list=await stripe.paymentIntents.list({customer:charge.customerId,created:{gte:Math.floor(charge.createAttemptedAt.getTime()/1000)-3600},limit:100});
  const matches=list.data.filter(i=>i.metadata.bundleenRecurringChargeId===charge.id);
  if(list.has_more||matches.length>1)throw new HoaWorkflowError("Recurring payment creation requires reconciliation.",409);
  return matches[0]??null;
}
/** No caller may dispatch until the adapter feature gate and all SQL guards are installed. */
export async function chargeRecurringSource(source:{monthlyBillId:string}|{visitId:string}) {
  const stripe=recurringTestClient();
  let charge=await prepareRecurringCharge(source);
  if (charge.reconciliationHoldReason) throw new HoaWorkflowError("Recurring payment requires billing review.",409);
  if(paymentCashCents(charge)===0){
    const {transferRecurringCharge}=await import("@/lib/server/recurring-transfers");
    await transferRecurringCharge(charge.id);
    return db.recurringCharge.findUniqueOrThrow({where:{id:charge.id}});
  }
  if (!charge.stripePaymentIntentId) {
    charge=await db.$transaction(async tx=>{
      const c=await lockRecurringCharge(tx,charge.id);
      if(c.stripePaymentIntentId)return c;
      if(c.reconciliationHoldReason)throw new HoaWorkflowError("Recurring payment requires billing review.",409);
      return c.createAttemptedAt?c:tx.recurringCharge.update({where:{id:c.id},data:{createAttemptedAt:new Date()}});
    });
    if(!charge.stripePaymentIntentId){
      // Stripe prints the description on the receipt it emails, which must name the seller (#146).
      const seller=(await chargeSellers(db,[charge])).get(charge.id)!;
      const intent=await earlierIntent(stripe,charge)??await stripe.paymentIntents.create({description:`Sold by ${seller}. Home service for ${charge.localMonth}, completed visits only. Bundleen collects this payment for ${seller}.`,amount:paymentCashCents(charge),currency:charge.currency,customer:charge.customerId,payment_method:charge.paymentMethodId,receipt_email:charge.receiptEmail,allowed_payment_method_types:["card"],transfer_group:`recurring_${charge.id}`,metadata:{bundleenRecurringChargeId:charge.id}},{idempotencyKey:`recurring_create_${charge.id}`});
      recurringIntentMatches(intent,charge);
      if(intent.status!=="requires_confirmation")throw new HoaWorkflowError("Unexpected unconfirmed recurring intent.",409);
      await db.recurringCharge.updateMany({where:{id:charge.id,stripePaymentIntentId:null},data:{stripePaymentIntentId:intent.id}});
    }
  }
  // The attempt timestamp must survive a network exception/transaction rollback.
  await db.$transaction(async tx=>{
    const c=await lockRecurringCharge(tx,charge.id);
    if(!c.stripePaymentIntentId)throw new HoaWorkflowError("Missing recurring processor identity.",409);
    const intent=await stripe.paymentIntents.retrieve(c.stripePaymentIntentId);
    const attempts=await tx.recurringChargeRecovery.findMany({where:{chargeId:c.id}});
    recurringIntentMatches(intent,c,attempts.map(a=>a.paymentMethodId));
    if(attempts.length || intent.status!=="requires_confirmation") {await recordRecurringIntent(tx,c,intent);return;}
    if(c.reconciliationHoldReason)throw new HoaWorkflowError("Recurring payment requires billing review.",409);
    if(!c.confirmAttemptedAt)await tx.recurringCharge.update({where:{id:c.id},data:{confirmAttemptedAt:new Date()}});
  });
  return db.$transaction(async tx=>{
    const c=await lockRecurringCharge(tx,charge.id);
    if(!c.stripePaymentIntentId)throw new HoaWorkflowError("Missing recurring processor identity.",409);
    let intent=await stripe.paymentIntents.retrieve(c.stripePaymentIntentId);
    const attempts=await tx.recurringChargeRecovery.findMany({where:{chargeId:c.id}});
    recurringIntentMatches(intent,c,attempts.map(a=>a.paymentMethodId));
    // Stripe says it is still unconfirmed, so confirming is safe however old the first attempt is.
    if(intent.status==="requires_confirmation" && !attempts.length) {
      if(c.reconciliationHoldReason || !c.confirmAttemptedAt)throw new HoaWorkflowError("Recurring confirmation requires reconciliation.",409);
      try { intent=await stripe.paymentIntents.confirm(intent.id,{off_session:true},{idempotencyKey:`recurring_confirm_${c.id}`}); }
      catch(error) {if(!(error instanceof Stripe.errors.StripeCardError))throw error;intent=await stripe.paymentIntents.retrieve(intent.id);}
    }
    return recordRecurringIntent(tx,c,intent);
  },{timeout:20000});
}

export async function getRecurringReceipt(actor:string,id:string){
 const stripe=recurringTestClient();
 const user=await db.user.findUnique({where:{id:actor}});
 const c=await db.recurringCharge.findUnique({where:{id}});
 if(!user?.isVerified||!c||c.payerUserId!==actor||!c.stripeChargeId||!c.stripePaymentIntentId)throw new HoaWorkflowError("Receipt not found.",404);
 requireStripeRecordMode(c);
 const charge=await stripe.charges.retrieve(c.stripeChargeId);
 if(charge.id!==c.stripeChargeId||charge.livemode!==stripeLivemode()||!charge.paid||charge.payment_intent!==c.stripePaymentIntentId||charge.customer!==c.customerId||charge.amount!==paymentCashCents(c)||charge.currency!==c.currency||!charge.receipt_url)throw new HoaWorkflowError("Receipt requires billing review.",409);
 let url:URL;try{url=new URL(charge.receipt_url);}catch{throw new HoaWorkflowError("Receipt is unavailable.",409);}
 if(url.protocol!=="https:"||url.hostname!=="pay.stripe.com"||url.port||url.username||url.password||!url.pathname.startsWith("/receipts/"))throw new HoaWorkflowError("Receipt is unavailable.",409);
 const current=await db.user.findUnique({where:{id:actor}});
 if(!current?.isVerified)throw new HoaWorkflowError("Receipt not found.",404);
 return url.href;
}
