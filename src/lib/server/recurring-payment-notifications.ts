import "server-only";
import { stripeMode } from "@/lib/server/stripe-mode";
import { recurringMoneyEnabled } from "@/lib/server/recurring-mode";
import { paymentCopy } from "@/lib/payment-mode-copy";
import { db } from "@/lib/server/db";
import { enqueueNotifications } from "@/lib/server/notifications";
export async function notifyRecurringPaymentProblem(id:string){
 if(!recurringMoneyEnabled())return;
 const c=await db.recurringCharge.findUnique({where:{id}});
 if(!c||!["failed","requires_action"].includes(c.status))return;
 const [payer,admins,attempt]=await Promise.all([db.user.findUnique({where:{id:c.payerUserId},select:{id:true,email:true}}),db.user.findMany({where:{role:"admin",adminAccess:{status:"active"}},select:{id:true,email:true}}),db.recurringChargeRecovery.findFirst({where:{chargeId:id},orderBy:{sequence:"desc"},select:{sequence:true}})]);
 const live=stripeMode()==="live",copy=paymentCopy(stripeMode()),origin=live?{}:{emailLinkOrigin:"stripe_test" as const};
 const title=live?"Recurring payment needs attention":"Recurring sandbox payment needs attention";
 const version=attempt?.sequence??0;
 await enqueueNotifications([
  ...(payer?[{userId:payer.id,email:payer.email,kind:"account" as const,...origin,emailPolicy:"required" as const,title,body:c.status==="requires_action"?`Your bank needs you to verify this ${copy.paymentNoun}. Sign in to continue.`:`Your recurring ${copy.paymentNoun} did not complete. Sign in to review the original amount and choose another ${copy.card}.`,linkPath:`/app/recurring-plans/${encodeURIComponent(c.planId)}`,dedupeKey:`recurring-payment:${id}:${version}:${c.status}:${payer.id}`}]:[]),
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
  ?["Bundleen paid a provider for an unpaid bill",`Bundleen sent ${usd(c.transferAmountCents??0)} to the provider for ${c.localMonth}. The resident still owes ${usd(c.amountCents)}.`]
  :["Add funds to pay a provider",`A resident has not paid for ${c.localMonth}, so Bundleen owes the provider up to ${usd(c.providerAmountCents)}. The Stripe balance is too low. The payment is tried again every day.`];
 await enqueueNotifications(admins.map(a=>({userId:a.id,email:a.email,kind:"account" as const,...origin,emailPolicy:"required" as const,title,body,linkPath:"/app/admin",dedupeKey:`provider-advance:${id}:${outcome}:${a.id}`})));
 return true;
}
