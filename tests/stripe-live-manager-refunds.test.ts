import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("@/lib/server/referral-credits",()=>({reserveReferralCredit:vi.fn().mockResolvedValue(null),recordReferralPaymentSuccess:vi.fn(),recordReferralPaymentRefund:vi.fn()}));
const m = vi.hoisted(() => ({ payment: {} as Record<string, any>, op: {} as Record<string, any>, remote: null as any,
  owner: vi.fn(), tx: vi.fn(), charge: vi.fn(), refundList: vi.fn(), refundCreate: vi.fn(), refundGet: vi.fn(), transferGet: vi.fn(), reverseList: vi.fn(), reverseCreate: vi.fn(), reverseGet: vi.fn(), audit: vi.fn(), writes: [] as string[] }));
vi.mock("stripe", () => ({ default: class { charges={retrieve:m.charge}; refunds={list:m.refundList,create:m.refundCreate,retrieve:m.refundGet}; transfers={retrieve:m.transferGet,listReversals:m.reverseList,createReversal:m.reverseCreate,retrieveReversal:m.reverseGet}; } }));
vi.mock("@/lib/server/db", () => {
  const tx = { $queryRaw: vi.fn(), user:{findUnique:m.owner}, adminAuditLog:{create:m.audit},
    stripeTestPayment:{findUnique:async()=>structuredClone(m.payment),findUniqueOrThrow:async()=>structuredClone(m.payment),update:async({data}:any)=>{Object.assign(m.payment,data);return structuredClone(m.payment);}},
    stripeTestRefund:{findUnique:async()=>m.op.id?structuredClone(m.op):null,findUniqueOrThrow:async()=>structuredClone(m.op),
      findFirst:async()=>m.op.id&&!['succeeded','failed'].includes(m.op.state)?structuredClone(m.op):null,
      findMany:async()=>[],create:async({data}:any)=>{m.op={...data,state:'pending'};return structuredClone(m.op);},
      update:async({data}:any)=>{Object.assign(m.op,data);return structuredClone(m.op);},
      updateMany:async({data}:any)=>{m.writes.push('attempt');for(const [key,value]of Object.entries(data))if(m.op[key]==null)m.op[key]=value;return{count:1};}},
  };
  return{db:{...tx,$transaction:(fn:any)=>m.tx.mock.calls.length>=0?m.tx(fn,tx):fn(tx)}};
});
import { processStripeTestRefund, requestStripeTestRefund } from "@/lib/server/stripe-test-refunds";
const refund = () => ({id:'re_1',amount:100,currency:'usd',charge:'ch_1',payment_intent:'pi_1',metadata:{bundleenRefundId:'refund1'},status:'succeeded'});
beforeEach(() => {
 for (const [key,value] of Object.entries({STRIPE_MODE:"live",NEXT_PUBLIC_STRIPE_MODE:"live",STRIPE_PAYMENTS_ENABLED:"1",STRIPE_SECRET_KEY:"sk_live_fixture",NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:"pk_live_fixture",STRIPE_WEBHOOK_SECRET:"whsec_platform",STRIPE_CONNECT_WEBHOOK_SECRET:"whsec_connect"}))vi.stubEnv(key,value);
  vi.resetAllMocks();vi.stubEnv("STRIPE_TEST_REFUNDS", "0");vi.stubEnv('STRIPE_SECRET_KEY','sk_live_fixture');m.writes=[];
  m.payment={stripeMode:"live",visitId:'visit',communityId:'community',providerUserId:'provider',residentUserId:'payer',amountCents:1000,amountRefundedCents:0,providerAmountCents:900,providerReversedCents:0,currency:'usd',customerId:'cus_1',providerAccountId:'acct_1',stripeChargeId:'ch_1',stripePaymentIntentId:'pi_1',stripeTransferId:'tr_1',status:'succeeded'};
  m.op={stripeMode:'live',id:'refund1',visitId:'visit',actorUserId:'admin',reason:'requested_by_customer',amountCents:100,refundedBeforeCents:0,cumulativeRefundCents:100,reversedBeforeCents:0,reversalCents:90,chargeId:'ch_1',transferId:'tr_1',state:'pending',stripeRefundId:null,stripeReversalId:null,refundAttemptedAt:null,reversalAttemptedAt:null};
  m.remote=null;m.tx.mockImplementation((fn,tx)=>fn(tx));
  m.owner.mockResolvedValue({role:'admin',isVerified:true,email:'owner@example.invalid',adminAccess:{status:'active',level:'owner',isStaffAccount:false,email:'owner@example.invalid'}});
  m.charge.mockResolvedValue({livemode:true,paid:true,disputed:false,amount:1000,amount_captured:1000,amount_refunded:0,currency:'usd',customer:'cus_1',payment_intent:'pi_1'});
  m.refundList.mockImplementation(async()=>({data:m.remote?[m.remote]:[],has_more:false}));
  m.refundCreate.mockImplementation(async()=>{m.writes.push('refund');m.remote=refund();return m.remote;});m.refundGet.mockImplementation(async()=>m.remote??refund());
  m.transferGet.mockResolvedValue({livemode:true,amount:900,currency:'usd',destination:'acct_1',source_transaction:'ch_1',amount_reversed:0});
  m.reverseList.mockResolvedValue({data:[],has_more:false});m.reverseCreate.mockImplementation(async()=>{m.writes.push('reverse');return{id:'trr_1',amount:90,currency:'usd',transfer:'tr_1',metadata:{bundleenRefundId:'refund1'}};});
});
afterEach(()=>vi.unstubAllEnvs());
it('records refund and proportional reversal separately with stable identities',async()=>{
  expect((await processStripeTestRefund('refund1')).state).toBe('succeeded');
  expect(m.payment).toMatchObject({amountRefundedCents:100,providerReversedCents:90,status:'partially_refunded'});
  expect(m.writes).toEqual(['attempt','refund','attempt','reverse']);
  expect(m.refundCreate).toHaveBeenCalledWith(expect.objectContaining({charge:'ch_1',amount:100}),{idempotencyKey:'refund_refund1'});
  expect(m.reverseCreate).toHaveBeenCalledWith('tr_1',expect.objectContaining({amount:90}),{idempotencyKey:'reverse_refund_refund1'});
  await processStripeTestRefund('refund1');expect(m.refundCreate).toHaveBeenCalledTimes(1);expect(m.reverseCreate).toHaveBeenCalledTimes(1);
});

it("disabled live mode blocks before Stripe calls",async()=>{vi.stubEnv("STRIPE_PAYMENTS_ENABLED","0");await expect(processStripeTestRefund("refund1")).rejects.toMatchObject({status:503});expect(m.refundCreate).not.toHaveBeenCalled();});

it("rejects persisted sandbox refund before remote calls",async()=>{m.op.stripeMode="test";await expect(processStripeTestRefund("refund1")).rejects.toMatchObject({status:409});expect(m.refundCreate).not.toHaveBeenCalled();});
