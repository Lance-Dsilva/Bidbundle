import { expect, it } from "vitest";
import { referralChargeAmounts, referralRefundAmounts } from "@/lib/referral-credit-amounts";
it("preserves service gross while applying the full reward", () => {
  expect(referralChargeAmounts(10000,1500)).toEqual({grossCents:10000,creditCents:1500,cashCents:8500});
});
it("fully credit-funded service has zero cash without a fake payment intent", () => {
  expect(referralChargeAmounts(1000,1500)).toEqual({grossCents:1000,creditCents:1000,cashCents:0});
});
it("leaves subminimum cash difference as unused credit rather than overcharging", () => {
  expect(referralChargeAmounts(1510,1500)).toEqual({grossCents:1510,creditCents:1460,cashCents:50});
  expect(referralChargeAmounts(50,49)).toEqual({grossCents:50,creditCents:0,cashCents:50});
});
it("cumulative refund allocation returns exactly original cash and credit", () => {
  for (const gross of [50,51,1510,9999]) for (const available of [0,1,49,1500,10000]) {
    const {creditCents,cashCents}=referralChargeAmounts(gross,available);
    let previousCash=0,previousCredit=0;
    for(let refunded=1;refunded<=gross;refunded++) {
      const next=referralRefundAmounts(gross,creditCents,refunded);
      expect(next.refundedCashCents).toBeGreaterThanOrEqual(previousCash);
      expect(next.restoredCreditCents).toBeGreaterThanOrEqual(previousCredit);
      expect(next.refundedCashCents+next.restoredCreditCents).toBe(refunded);
      previousCash=next.refundedCashCents;previousCredit=next.restoredCreditCents;
    }
    expect(previousCash).toBe(cashCents);expect(previousCredit).toBe(creditCents);
  }
});
it.each([-1,NaN,Infinity,1.5,Number.MAX_SAFE_INTEGER+1])("rejects invalid cents %s", value=>{
  expect(()=>referralChargeAmounts(100,value)).toThrow();
  expect(()=>referralRefundAmounts(100,0,value)).toThrow();
});
it("rejects refunds above gross and unsupported tiny service values",()=>{
  expect(()=>referralRefundAmounts(100,101,1)).toThrow();
  expect(()=>referralRefundAmounts(100,50,101)).toThrow();
  expect(()=>referralChargeAmounts(49,100)).toThrow();
});

it("limits credit to the Bundleen fee when a cap is given (#137)",()=>{
  expect(referralChargeAmounts(3575,5000,325)).toEqual({grossCents:3575,creditCents:325,cashCents:3250});
  expect(referralChargeAmounts(3575,100,325)).toEqual({grossCents:3575,creditCents:100,cashCents:3475});
  expect(referralChargeAmounts(3575,5000,0)).toEqual({grossCents:3575,creditCents:0,cashCents:3575});
  expect(()=>referralChargeAmounts(3575,100,-1)).toThrow();
});
