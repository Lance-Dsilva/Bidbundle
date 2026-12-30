import "server-only";
import { stripeLivemode } from "@/lib/server/stripe-mode";
import { accountField, payoutField, requireStripeRecordMode } from "@/lib/server/stripe-provenance";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { lockRecurringCharge, recurringTestClient } from "@/lib/server/recurring-payments";
import { recurringLineRefundBalance } from "@/lib/recurring-financial-amounts";
import type { Prisma, RecurringCharge } from "@/generated/prisma/client";
import type Stripe from "stripe";
import { recurringMonthBounds } from "@/lib/server/recurring-calendar";
import { addDaysToDateKey, zonedDateKey } from "@/lib/server/timezone";
import { paymentCashCents, paymentRefundedCashCents, providerTransferSource } from "@/lib/referral-credit-amounts";
import { recordReferralPaymentSuccess } from "@/lib/server/referral-credits";
/** A provider is paid after the resident's payment clears (provider agreement 4.4 and 4.5).
 * PROVIDER_PAY_GUARANTEE=1 brings back the earlier promise: paid within 45 days after the
 * service month even if the resident has not paid. Starting on day 40 leaves days to retry. */
export const providerPayGuaranteed=()=>process.env.PROVIDER_PAY_GUARANTEE==="1";
export const PROVIDER_ADVANCE_DAYS=40;
const ADVANCE_STATUSES=["pending","failed","requires_action","canceled"];
export function providerAdvanceDue(c:Pick<RecurringCharge,"status"|"paidAt"|"localMonth"|"amountCents"|"cashAmountCents">,timezone:string,now=new Date()){
 return providerPayGuaranteed()&&ADVANCE_STATUSES.includes(c.status)&&!c.paidAt&&paymentCashCents(c)>0&&zonedDateKey(now,timezone)>=addDaysToDateKey(recurringMonthBounds(c.localMonth,timezone).next,PROVIDER_ADVANCE_DAYS);
}
export const ADVANCE_NEEDS_FUNDS="Bundleen’s Stripe balance cannot cover this provider payment yet.";
const remoteId=(v:string|{id:string}|null)=>typeof v==="string"?v:v?.id??null;
async function eligibility(tx:Prisma.TransactionClient,c:RecurringCharge,advance:boolean){
 const creditOnly=paymentCashCents(c)===0&&c.referralCreditCents===c.amountCents;
 if(c.reconciliationHoldReason || !advance&&!(creditOnly&&c.status==="pending")&&(!["succeeded","partially_refunded"].includes(c.status) || (!creditOnly&&(!c.stripeChargeId || !c.stripePaymentIntentId))))throw new HoaWorkflowError("Recurring payout requires a reconciled paid charge.",409);
 const lines=await tx.recurringChargeLine.findMany({where:{chargeId:c.id}});
 if(await tx.serviceQualityClaim.findFirst({select:{id:true},where:{visitId:{in:lines.map(l=>l.visitId)},resolution:{in:["reported","redo_pending","refund_pending"]}}}))throw new HoaWorkflowError("Resolve the service claim before provider payout.",409);
 if(await tx.recurringChargeRefund.findFirst({where:{chargeId:c.id,status:{not:"succeeded"}}}))throw new HoaWorkflowError("Finish the pending recurring refund first.",409);
 await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id"=${c.providerUserId} FOR SHARE`;
 await tx.$queryRaw`SELECT "userId" FROM "ProviderProfile" WHERE "userId"=${c.providerUserId} FOR SHARE`;
 const profile=await tx.providerProfile.findUnique({where:{userId:c.providerUserId}});
 if(profile?.accountStatus!=="active"||profile[payoutField()]!=="active"||profile[accountField()]!==c.providerAccountId)throw new HoaWorkflowError("Original provider payout account requires review.",409);
 return lines.reduce((n,l)=>n+recurringLineRefundBalance(l,l.refundedCents).providerRemainingCents,0);
}
function verify(t:Stripe.Transfer,c:RecurringCharge){
 if(t.livemode!==stripeLivemode()||t.amount!==c.transferAmountCents||t.currency!==c.currency||remoteId(t.destination)!==c.providerAccountId||remoteId(t.source_transaction)!==providerTransferSource(c)||t.transfer_group!==`recurring_${c.id}`||t.metadata.bundleenRecurringChargeId!==c.id||t.amount_reversed!==c.providerReversedCents)throw new HoaWorkflowError("Recurring transfer identity requires reconciliation.",409);
}
async function verifyFunding(stripe:Stripe,c:RecurringCharge,advance:boolean){
 if(!advance&&paymentCashCents(c)>0){
  const charge=await stripe.charges.retrieve(c.stripeChargeId!);
  if(charge.livemode!==stripeLivemode()||!charge.paid||charge.disputed||charge.amount!==paymentCashCents(c)||charge.currency!==c.currency||remoteId(charge.customer)!==c.customerId||remoteId(charge.payment_intent)!==c.stripePaymentIntentId||charge.amount_refunded!==paymentRefundedCashCents(c))throw new HoaWorkflowError("Recurring charge requires reconciliation before payout.",409);
 }
 const account=await stripe.accounts.retrieve(c.providerAccountId);
 if(account.id!==c.providerAccountId||account.metadata?.bundleenProviderUserId!==c.providerUserId||account.capabilities?.transfers!=="active"||!account.payouts_enabled)throw new HoaWorkflowError("Provider payouts are unavailable.",409);
 if(advance||c.referralCreditCents>0){
  const balance=await stripe.balance.retrieve();
  const available=balance.available.filter(b=>b.currency===c.currency).reduce((n,b)=>n+b.amount,0);
  if(balance.livemode!==stripeLivemode()||available<(c.transferAmountCents??c.providerAmountCents)+c.hoaShareCents)throw new HoaWorkflowError(advance?ADVANCE_NEEDS_FUNDS:"Referral payment is awaiting platform funding. Your credit is reserved; no card charge or reduced provider payout will be substituted.",409);
 }
}
async function recordTransfer(tx:Prisma.TransactionClient,c:RecurringCharge,id:string){
 await tx.recurringCharge.update({where:{id:c.id},data:{stripeTransferId:id,...(paymentCashCents(c)===0&&!c.paidAt?{status:"succeeded",paidAt:new Date(),creditSettledAt:new Date()}: {})}});
 if(paymentCashCents(c)===0)await recordReferralPaymentSuccess(tx,{kind:"recurring",id:c.id});
}
export async function transferRecurringCharge(id:string){
 const stripe=recurringTestClient();
 let c=await db.recurringCharge.findUniqueOrThrow({where:{id}});
 if(c.stripeTransferId)return;
 requireStripeRecordMode(c);
 const checked=!!c.transferAttemptedAt;
 // Read-only recovery always precedes new eligibility checks, including new holds.
 if(c.transferAttemptedAt){
  const list=await stripe.transfers.list({transfer_group:`recurring_${c.id}`,limit:100});
  const matches=list.data.filter(t=>t.metadata.bundleenRecurringChargeId===c.id);
  if(list.has_more||matches.length>1)throw new HoaWorkflowError("Recurring transfer needs reconciliation.",409);
  if(matches.length){verify(matches[0],c);await db.$transaction(async tx=>{const current=await lockRecurringCharge(tx,id);verify(matches[0],current);await recordTransfer(tx,current,matches[0].id);});return;}
 }
 c=await db.$transaction(async tx=>{
  const current=await lockRecurringCharge(tx,id);
  if(current.stripeTransferId)return current;
  // A resident payment recorded in the meantime takes the normal path.
  const plan=await tx.recurringPlan.findUniqueOrThrow({where:{id:current.planId},select:{timezone:true}});
  const advance=!!current.providerAdvancedAt||(!current.transferAttemptedAt&&providerAdvanceDue(current,plan.timezone));
  const amount=await eligibility(tx,current,advance);
  if(amount===0)return current;
  await verifyFunding(stripe,current,advance);
  // An earlier attempt is safe to repeat: Stripe was just asked and has no transfer for
  // this charge. Without that check, wait, because another run may have just reserved it.
  if(current.transferAttemptedAt){if(!checked)throw new HoaWorkflowError("Another provider transfer attempt is in progress.",409);return current;}
  return tx.recurringCharge.update({where:{id},data:{transferAttemptedAt:new Date(),...(advance?{providerAdvancedAt:new Date()}:{}),transferAmountCents:amount,transferBaseProviderDebitCents:current.providerAmountCents-amount}});
 },{timeout:20000});
 if(c.stripeTransferId||!c.transferAttemptedAt||!c.transferAmountCents)return;
 await db.$transaction(async tx=>{
  const current=await lockRecurringCharge(tx,id);
  if(current.stripeTransferId)return;
  await eligibility(tx,current,!!current.providerAdvancedAt);
  if(!current.transferAttemptedAt)throw new HoaWorkflowError("Recurring payout requires reconciliation.",409);
  await verifyFunding(stripe,current,!!current.providerAdvancedAt);
  const transfer=await stripe.transfers.create({amount:current.transferAmountCents!,currency:current.currency,destination:current.providerAccountId,...(providerTransferSource(current)?{source_transaction:providerTransferSource(current)!}:{}),transfer_group:`recurring_${current.id}`,metadata:{bundleenRecurringChargeId:current.id}},{idempotencyKey:`recurring_transfer_${current.id}`});
  verify(transfer,current);
  await recordTransfer(tx,current,transfer.id);
 },{timeout:20000});
}
