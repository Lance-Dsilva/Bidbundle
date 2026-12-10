import "server-only";
import { stripeLivemode } from "@/lib/server/stripe-mode";
import type Stripe from "stripe";
import { paymentCashCents, paymentRefundedCashCents } from "@/lib/referral-credit-amounts";
import { HoaWorkflowError } from "@/lib/server/hoa";
/** Recovered intent success can predate an external refund/dispute. Never earn
 * a spendable reward from that stale status without current charge evidence. */
export async function referralPaymentChargeHold(stripe:Stripe,intent:Stripe.PaymentIntent,payment:{amountCents:number;cashAmountCents?:number|null;referralCreditCents?:number;amountRefundedCents?:number;refundedCents?:number;currency:string;customerId:string}){
 if(process.env.REFERRAL_CREDITS!=="1"&&!(payment.referralCreditCents!>0))return null;
 const id=typeof intent.latest_charge==="string"?intent.latest_charge:intent.latest_charge?.id;
 if(!id)throw new HoaWorkflowError("Referral payment needs charge evidence.",409);
 const charge=await stripe.charges.retrieve(id);
 const remoteId=(value:string|{id:string}|null)=>typeof value==="string"?value:value?.id??null;
 if(charge.id!==id||charge.livemode !== stripeLivemode()||!charge.paid||charge.amount!==paymentCashCents(payment)||charge.currency!==payment.currency||remoteId(charge.customer)!==payment.customerId||remoteId(charge.payment_intent)!==intent.id||!Number.isSafeInteger(charge.amount_refunded)||charge.amount_refunded<0||charge.amount_refunded>charge.amount)throw new HoaWorkflowError("Referral payment charge identity requires review.",409);
 return charge.disputed?"processor_dispute":charge.amount_refunded!==paymentRefundedCashCents(payment)?"unreconciled_refund_balance":null;
}
