import "server-only";
import { stripeMode } from "@/lib/server/stripe-mode";
import { recurringMoneyEnabled } from "@/lib/server/recurring-mode";
import { paymentCopy } from "@/lib/payment-mode-copy";
import { db } from "@/lib/server/db";
import { enqueueNotifications } from "@/lib/server/notifications";
const monthName=(month:string)=>new Intl.DateTimeFormat("en-US",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${month}-01T00:00:00Z`));
export async function notifyRecurringPaymentProblem(id:string){
 if(!recurringMoneyEnabled())return;
 const c=await db.recurringCharge.findUnique({where:{id}});
 if(!c||!["failed","requires_action"].includes(c.status))return;
 const [payer,admins,attempt]=await Promise.all([db.user.findUnique({where:{id:c.payerUserId},select:{id:true,email:true}}),db.user.findMany({where:{role:"admin",adminAccess:{status:"active"}},select:{id:true,email:true}}),db.recurringChargeRecovery.findFirst({where:{chargeId:id},orderBy:{sequence:"desc"},select:{sequence:true}})]);
 const live=stripeMode()==="live",copy=paymentCopy(stripeMode()),origin=live?{}:{emailLinkOrigin:"stripe_test" as const};
 const title=live?"Recurring payment needs attention":"Recurring sandbox payment needs attention";
 const version=attempt?.sequence??0;
 // The provider agreement (4.5) says we tell the provider when a resident's payment fails. Once per bill, without the reason.
 const sub=c.status==="failed"?await db.recurringSubscription.findUnique({where:{id:c.subscriptionId},select:{unitId:true}}):null;
 const [provider,unit]=sub?await Promise.all([db.user.findUnique({where:{id:c.providerUserId},select:{id:true,email:true}}),db.communityUnit.findUnique({where:{id:sub.unitId},select:{label:true,community:{select:{name:true}}}})]):[null,null];
 await enqueueNotifications([
  ...(payer?[{userId:payer.id,email:payer.email,kind:"account" as const,...origin,emailPolicy:"required" as const,title,body:c.status==="requires_action"?`Your bank needs you to verify this ${copy.paymentNoun}. Sign in to continue.`:`Your recurring ${copy.paymentNoun} did not complete. Sign in to review the original amount and choose another ${copy.card}. We try the same card again 3 and 7 days after it first failed. If the bill is still unpaid then, your visits pause until you pay.`,linkPath:`/app/recurring-plans/${encodeURIComponent(c.planId)}`,dedupeKey:`recurring-payment:${id}:${version}:${c.status}:${payer.id}`}]:[]),
  ...(provider&&unit?[{userId:provider.id,email:provider.email,kind:"account" as const,...origin,emailPolicy:"required" as const,title:"A resident’s payment did not go through",body:`The payment for ${unit.label}, ${unit.community.name} for ${monthName(c.localMonth)} did not go through. We are trying to collect it. You are paid for completed visits when the resident pays. We will tell you if you should stop visiting.`,linkPath:"/app/provider/dashboard",dedupeKey:`recurring-payment-provider:${id}`}]:[]),
  ...admins.map(a=>({userId:a.id,email:a.email,kind:"account" as const,...origin,emailPolicy:"required" as const,title,body:`A recurring ${copy.paymentNoun} requires follow-up. This notice does not authorize a provider transfer.`,linkPath:"/app/admin",dedupeKey:`recurring-payment:${id}:${version}:${c.status}:${a.id}`}))
 ]);
}

/** Tells admins that Bundleen paid a provider for a resident who has not paid, or needs balance to do it. */
export async function notifyProviderAdvance(id:string,outcome:"paid"|"needs_funds"){
 const c=await db.recurringCharge.findUnique({where:{id}});
 if(!c||(outcome==="paid"&&(!c.providerAdvancedAt||!c.stripeTransferId)))return false;
 const admins=await db.user.findMany({where:{role:"admin",adminAccess:{status:"active"}},select:{id:true,email:true}});
 const origin=stripeMode()==="live"?{}:{emailLinkOrigin:"stripe_test" as const};
 const usd=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:c.currency}).format(cents/100);
 const [title,body]=outcome==="paid"
  ?["Bundleen paid a provider for an unpaid bill",`Bundleen sent ${usd(c.transferAmountCents??0)} to the provider for ${monthName(c.localMonth)}. The resident still owes ${usd(c.amountCents)}.`]
  :["Add funds to pay a provider",`A resident has not paid for ${monthName(c.localMonth)}, so Bundleen owes the provider up to ${usd(c.providerAmountCents)}. The Stripe balance is too low. The payment is tried again every day.`];
 await enqueueNotifications(admins.map(a=>({userId:a.id,email:a.email,kind:"account" as const,...origin,emailPolicy:"required" as const,title,body,linkPath:"/app/admin",dedupeKey:`provider-advance:${id}:${outcome}:${a.id}`})));
 return true;
}

/** Tells the resident, the provider and admins that a home's visits paused or resumed. The provider is not told why. */
export async function notifyPaymentPause(subscriptionId:string,outcome:"paused"|"resumed",since:Date,fromDate:string|null){
 const sub=await db.recurringSubscription.findUnique({where:{id:subscriptionId}});if(!sub)return;
 const plan=await db.recurringPlan.findUniqueOrThrow({where:{id:sub.planId}});
 const [people,unit,admins]=await Promise.all([
  db.user.findMany({where:{id:{in:[sub.payerUserId,plan.providerUserId]}},select:{id:true,email:true}}),
  db.communityUnit.findUniqueOrThrow({where:{id:sub.unitId},select:{label:true,community:{select:{name:true}}}}),
  outcome==="paused"?db.user.findMany({where:{role:"admin",adminAccess:{status:"active"}},select:{id:true,email:true}}):[],
 ]);
 const home=`${unit.label}, ${unit.community.name}`,origin=stripeMode()==="live"?{}:{emailLinkOrigin:"stripe_test" as const};
 const from=fromDate?` from ${new Intl.DateTimeFormat("en-US",{month:"long",day:"numeric",timeZone:"UTC"}).format(new Date(`${fromDate}T00:00:00Z`))}`:"";
 const text=(id:string)=>id===sub.payerUserId
  ?outcome==="paused"?["Your visits are paused","A bill for this service is still unpaid, so your visits are paused. Pay the bill to start them again.",`/app/recurring-plans/${encodeURIComponent(plan.id)}`]:["Your visits start again",`Thank you. Your bill is paid and your visits start again${from||" on the next route day"}.`,`/app/recurring-plans/${encodeURIComponent(plan.id)}`]
  :id===plan.providerUserId
  ?outcome==="paused"?["Do not visit this home for now",`Visits to ${home} are paused. Please do not visit until we tell you they start again. You are paid for completed visits when the resident pays.`,"/app/provider/dashboard"]:["Visits to a home start again",`Visits to ${home} start again${from||" on the next route day"}. Please add the home back to your day plan.`,"/app/provider/dashboard"]
  :["A home's visits are paused",`${home} has a bill unpaid for 7 days, so its visits are paused.`,"/app/admin/failed-payments"];
 await enqueueNotifications([...people,...admins].map(person=>{const [title,body,linkPath]=text(person.id);return{userId:person.id,email:person.email,kind:"account" as const,...origin,emailPolicy:"required" as const,title,body,linkPath,dedupeKey:`payment-${outcome}:${subscriptionId}:${since.getTime()}:${person.id}`};}));
}
