import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
const mocks = vi.hoisted(() => ({ready:true, visits:vi.fn(), card:vi.fn(), payment:vi.fn(), offer:vi.fn()}));
vi.mock('next/navigation',()=>({notFound:()=>{throw new Error('NOT_FOUND');}}));
vi.mock('@/lib/server/auth',()=>({requireRole:async()=>({id:'resident'})}));
vi.mock('@/lib/server/stripe-payment-readiness',()=>({stripePaymentsReady:()=>mocks.ready}));
vi.mock('@/lib/server/stripe-feature-enabled',()=>({stripeFeatureEnabled:()=>mocks.ready}));
vi.mock('@/lib/server/db',()=>({db:{serviceVisit:{findMany:mocks.visits},stripeTestCard:{findFirst:mocks.card},stripeTestPayment:{findUnique:mocks.payment}}}));
vi.mock('@/lib/server/visit-billing-consent',()=>({getVisitBillingOffer:mocks.offer}));
vi.mock('@/lib/server/stripe-test-payment-history',()=>({listResidentTestPayments:async()=>null}));
vi.mock('@/components/billing/ResidentBillingCard',()=>({ResidentBillingCard:()=>null}));
vi.mock('@/components/billing/PaymentRecovery',()=>({PaymentRecovery:()=>null}));
vi.mock('@/components/billing/PaymentHistory',()=>({PaymentHistory:()=>null}));
vi.mock('@/components/billing/SandboxBetaBadge',()=>({SandboxBetaBadge:()=>null}));
import BillingPage from '@/app/app/homeowner/billing/page';
import RecoveryPage from '@/app/app/homeowner/billing/payments/[visitId]/page';
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv('STRIPE_MODE','live');mocks.ready=true;});
afterEach(()=>vi.unstubAllEnvs());
it('shows setup status without loading any billing records while live credentials are pending',async()=>{
 mocks.ready=false;
 expect(renderToStaticMarkup(await BillingPage({searchParams:Promise.resolve({})}))).toContain('Payments are being set up');
 expect(mocks.visits).not.toHaveBeenCalled();expect(mocks.payment).not.toHaveBeenCalled();expect(mocks.offer).not.toHaveBeenCalled();
});
it('historical sandbox agreements cannot break the live billing page',async()=>{
 mocks.visits.mockImplementation(async(query)=>query.where.occurrence.agreement.stripeMode==='live'?[]:[{occurrence:{agreementId:'sandbox_agreement',agreement:{request:{title:'Old sandbox service'}}}}]);
 mocks.offer.mockRejectedValue(new Error('Sandbox agreement must never enter live offer loading'));
 expect(renderToStaticMarkup(await BillingPage({searchParams:Promise.resolve({})}))).toContain('No services need payment setup');
 expect(mocks.offer).not.toHaveBeenCalled();
});
it('rejects a direct sandbox payment URL even for its original payer in live mode',async()=>{
 mocks.payment.mockResolvedValue({stripeMode:'test',residentUserId:'resident',amountCents:500,currency:'usd'});
 await expect(RecoveryPage({params:Promise.resolve({visitId:'old_test_visit'})})).rejects.toThrow('NOT_FOUND');
});
