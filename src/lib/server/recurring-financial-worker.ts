import { notifyProviderAdvance, notifyRecurringPaymentProblem } from "@/lib/server/recurring-payment-notifications";
import "server-only";
import { stripeMode } from "@/lib/server/stripe-mode";
import { recurringMoneyEnabled } from "@/lib/server/recurring-mode";
import { QUALITY_REPORT_WINDOW_MS } from "@/lib/validation/service-quality";
import { db } from "@/lib/server/db";
import { sealRecurringMonth } from "@/lib/server/recurring-plans";
import { chargeRecurringSource } from "@/lib/server/recurring-payments";
import { ADVANCE_NEEDS_FUNDS, PROVIDER_ADVANCE_DAYS, providerPayGuaranteed, transferRecurringCharge } from "@/lib/server/recurring-transfers";
import { applyPaymentPause, homesToCheck, retryFailedPayment } from "@/lib/server/recurring-payment-pause";
import { processRecurringRefund } from "@/lib/server/recurring-refunds";
type Candidate={key:string;planId:string;subscriptionId:string;month:string;visitId:string|null};
/** New bills wait until the problem-report window has closed for every visit they cover
 * and every report about them is settled.
 * Bounded fair scan: durable cursor advances even for a source needing intervention. */
async function candidates(){const reportableAfter=new Date(Date.now()-QUALITY_REPORT_WINDOW_MS);return db.$transaction(async tx=>{
 await tx.recurringFinancialCursor.upsert({where:{id:"sources"},create:{id:"sources"},update:{}});
 await tx.$queryRaw`SELECT id FROM "RecurringFinancialCursor" WHERE id='sources' FOR UPDATE`;
 const cursor=await tx.recurringFinancialCursor.findUniqueOrThrow({where:{id:"sources"}});
 const page=(after:string)=>tx.$queryRaw<Candidate[]>`
 WITH sources AS (
  SELECT DISTINCT 'monthly:'||p.id||':'||s.id||':'||v."recurringMonth" AS key,p.id AS "planId",s.id AS "subscriptionId",v."recurringMonth" AS month,NULL::text AS "visitId"
  FROM "ServiceVisit" v JOIN "RecurringSubscription" s ON s.id=v."recurringSubscriptionId" JOIN "RecurringPlan" p ON p.id=s."planId"
  WHERE p."stripeMode"=${stripeMode()} AND p."billingMode"='monthly' AND v."redoOfVisitId" IS NULL AND v."recurringMonth"<to_char(clock_timestamp() AT TIME ZONE p.timezone,'YYYY-MM')
   AND NOT EXISTS(SELECT 1 FROM "ServiceVisit" w WHERE w."recurringSubscriptionId"=s.id AND w."recurringMonth"=v."recurringMonth" AND w."redoOfVisitId" IS NULL AND w."completedAt" AT TIME ZONE 'UTC'>=${reportableAfter})
   AND NOT EXISTS(SELECT 1 FROM "ServiceVisit" w JOIN "ServiceQualityClaim" q ON q."visitId"=w.id WHERE w."recurringSubscriptionId"=s.id AND w."recurringMonth"=v."recurringMonth" AND q.resolution IN ('reported','redo_pending','refund_pending'))
   AND NOT EXISTS(SELECT 1 FROM "RecurringMonthlyBill" b WHERE b."planId"=p.id AND b."subscriptionId"=s.id AND b.month=v."recurringMonth" AND b."amountCents"=0)
   AND NOT EXISTS(SELECT 1 FROM "RecurringMonthlyBill" b JOIN "RecurringCharge" c ON c."monthlyBillId"=b.id WHERE b."planId"=p.id AND b."subscriptionId"=s.id AND b.month=v."recurringMonth")
  UNION ALL
  SELECT 'visit:'||v.id,p.id,s.id,v."recurringMonth",v.id FROM "ServiceVisit" v JOIN "RecurringSubscription" s ON s.id=v."recurringSubscriptionId" JOIN "RecurringPlan" p ON p.id=s."planId"
  WHERE p."stripeMode"=${stripeMode()} AND p."billingMode"='per_visit' AND v.status='completed' AND v."completedAt" AT TIME ZONE 'UTC'<${reportableAfter} AND v."redoOfVisitId" IS NULL AND NOT EXISTS(SELECT 1 FROM "RecurringCharge" c WHERE c."sourceVisitId"=v.id)
   AND NOT EXISTS(SELECT 1 FROM "ServiceQualityClaim" q WHERE q."visitId"=v.id AND q.resolution IN ('reported','redo_pending','refund_pending','not_charged'))
 ) SELECT * FROM sources WHERE key>${after} ORDER BY key LIMIT 10`;
 let rows=await page(cursor.lastKey??"");if(!rows.length&&cursor.lastKey)rows=await page("");
 await tx.recurringFinancialCursor.update({where:{id:"sources"},data:{lastKey:rows.at(-1)?.key??null}});
 return rows;
});}
const BATCH=10;
/** Runs in rounds of 10 per step until nothing new is left or `deadline` passes. The job
 * runs once a day, so one round alone would leave a second service's bills for tomorrow. */
export async function runRecurringFinancialWorker(deadline=Date.now()+20_000){
 const result={prepared:0,reconciled:0,transferred:0,advanced:0,refunded:0,paused:0,resumed:0,failed:0};
 if(!recurringMoneyEnabled())return result;
 const mode=stripeMode(),done=new Set<string>();let round=0,worked=true;
 // The first round always runs whole; later work starts only while there is time.
 const next=(key:string)=>{if(done.has(key)||(round>0&&Date.now()>=deadline))return false;done.add(key);worked=true;return true;};
 const skip=(step:string)=>({notIn:[...done].filter(key=>key.startsWith(`${step}:`)).map(key=>key.slice(step.length+1))});
 for(;worked&&(round===0||Date.now()<deadline);round++){
  worked=false;
  for(const source of await candidates()){
   if(!next(`source:${source.key}`))continue;
   try{if(source.visitId)await chargeRecurringSource({visitId:source.visitId});else{const bill=await sealRecurringMonth(source.planId,source.subscriptionId,source.month);if(bill.amountCents>0)await chargeRecurringSource({monthlyBillId:bill.id});}result.prepared++;}catch{result.failed++;}
  }
  const pending=await db.recurringCharge.findMany({where:{id:skip("pending"),stripeMode:mode,status:{in:["pending","processing","failed","requires_action"]},reconciliationHoldReason:null},orderBy:{updatedAt:"asc"},take:BATCH});
  for(const c of pending){if(!next(`pending:${c.id}`))continue;try{await chargeRecurringSource(c.monthlyBillId?{monthlyBillId:c.monthlyBillId}:{visitId:c.sourceVisitId!});await retryFailedPayment(c.id);await notifyRecurringPaymentProblem(c.id);result.reconciled++;}catch{result.failed++;}finally{await db.recurringCharge.update({where:{id:c.id},data:{updatedAt:new Date()}});}}
  for(const s of await homesToCheck([...done].filter(key=>key.startsWith("home:")).map(key=>key.slice(5)))){if(!next(`home:${s.id}`))continue;try{const change=await applyPaymentPause(s.id);if(change)result[change]++;}catch{result.failed++;}}
  const refunds=await db.recurringChargeRefund.findMany({where:{id:skip("refund"),stripeMode:mode,status:{in:["pending","reversal_pending"]}},orderBy:{updatedAt:"asc"},take:BATCH});
  for(const r of refunds){if(!next(`refund:${r.id}`))continue;try{await processRecurringRefund(r.id);result.refunded++;}catch{result.failed++;}finally{await db.recurringChargeRefund.update({where:{id:r.id},data:{updatedAt:new Date()}});}}
  const unpaid=await db.recurringCharge.findMany({where:{id:skip("payout"),stripeMode:mode,stripeTransferId:null,status:{in:["succeeded","partially_refunded"]}},orderBy:{updatedAt:"asc"},take:BATCH});
  for(const c of unpaid){if(!next(`payout:${c.id}`))continue;try{await transferRecurringCharge(c.id);result.transferred++;}catch{result.failed++;}finally{await db.recurringCharge.update({where:{id:c.id},data:{updatedAt:new Date()}});}}
  for(const c of await overdueForProvider(mode)){if(!next(`advance:${c.id}`))continue;try{await transferRecurringCharge(c.id);if(await notifyProviderAdvance(c.id,"paid"))result.advanced++;}catch(error){result.failed++;if(error instanceof Error&&error.message===ADVANCE_NEEDS_FUNDS)await notifyProviderAdvance(c.id,"needs_funds").catch(()=>false);}finally{await db.recurringCharge.update({where:{id:c.id},data:{updatedAt:new Date()}});}}
 }
 return result;
}
/** Unpaid long enough after the service month that Bundleen pays the provider itself, when that promise is on. A payment already begun is always finished. */
async function overdueForProvider(mode:string){return db.$queryRaw<Array<{id:string}>>`
 SELECT c.id FROM "RecurringCharge" c JOIN "RecurringPlan" p ON p.id=c."planId"
 WHERE c."stripeMode"=${mode} AND c."stripeTransferId" IS NULL AND c."reconciliationHoldReason" IS NULL
  AND (c."providerAdvancedAt" IS NOT NULL OR (${providerPayGuaranteed()} AND c."transferAttemptedAt" IS NULL AND c."paidAt" IS NULL AND c.status IN ('pending','failed','requires_action','canceled')))
  AND coalesce(c."cashAmountCents",c."amountCents")>0
  AND (clock_timestamp() AT TIME ZONE p.timezone)::date>=((c."localMonth"||'-01')::date+interval '1 month')::date+${PROVIDER_ADVANCE_DAYS}::integer
 ORDER BY c."updatedAt",c.id LIMIT 10`;}
