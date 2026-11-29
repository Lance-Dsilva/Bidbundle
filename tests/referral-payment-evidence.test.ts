import {afterEach,expect,it,vi} from "vitest";
import {referralPaymentChargeHold} from "@/lib/server/referral-payment-evidence";
const payment={amountCents:1000,cashAmountCents:500,referralCreditCents:500,currency:"usd",customerId:"cus"};
const intent={id:"pi",status:"succeeded",latest_charge:"ch"} as any;
const charge={id:"ch",livemode:false,paid:true,amount:500,currency:"usd",customer:"cus",payment_intent:"pi",amount_refunded:0,disputed:false};
afterEach(()=>vi.unstubAllEnvs());
it.each([{disputed:true,amount_refunded:0,hold:"processor_dispute"},{disputed:false,amount_refunded:50,hold:"unreconciled_refund_balance"}])("does not trust stale succeeded intent when current charge needs review %j",async({hold,...changed})=>{const retrieve=vi.fn().mockResolvedValue({...charge,...changed});expect(await referralPaymentChargeHold({charges:{retrieve}} as any,intent,payment)).toBe(hold);expect(retrieve).toHaveBeenCalledWith("ch");});
it("checks cash identity rather than gross before permitting a reward",async()=>{const retrieve=vi.fn().mockResolvedValue(charge);expect(await referralPaymentChargeHold({charges:{retrieve}} as any,intent,payment)).toBeNull();retrieve.mockResolvedValue({...charge,amount:1000});await expect(referralPaymentChargeHold({charges:{retrieve}} as any,intent,payment)).rejects.toMatchObject({status:409});});

it("preserves a legitimately recorded cash refund without a new hold",async()=>{const retrieve=vi.fn().mockResolvedValue({...charge,amount_refunded:50});expect(await referralPaymentChargeHold({charges:{retrieve}} as any,intent,{...payment,refundedCents:100})).toBeNull();expect(await referralPaymentChargeHold({charges:{retrieve}} as any,intent,{...payment,amountRefundedCents:100})).toBeNull();});
