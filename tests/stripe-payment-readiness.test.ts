import {afterEach,expect,it,vi} from 'vitest';
import {stripePaymentsReady,assertStripePaymentsReady} from '@/lib/server/stripe-payment-readiness';
afterEach(()=>vi.unstubAllEnvs());
it('fails closed in live mode until explicitly enabled and fully configured',()=>{
 vi.stubEnv('STRIPE_MODE','live'); vi.stubEnv('STRIPE_PAYMENTS_ENABLED','0');
 expect(stripePaymentsReady()).toBe(false); expect(()=>assertStripePaymentsReady()).toThrow('Payments are being set up');
 vi.stubEnv('STRIPE_PAYMENTS_ENABLED','1');
 for(const [key,value] of Object.entries({NEXT_PUBLIC_STRIPE_MODE:'live',STRIPE_SECRET_KEY:'sk_live_fixture',NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'pk_live_fixture',STRIPE_WEBHOOK_SECRET:'whsec_platform',STRIPE_CONNECT_WEBHOOK_SECRET:'whsec_connect'}))vi.stubEnv(key,value);
 expect(stripePaymentsReady()).toBe(true);
 vi.stubEnv('STRIPE_CONNECT_WEBHOOK_SECRET','');expect(stripePaymentsReady()).toBe(false);
});
it('leaves sandbox feature gating to existing callers',()=>{vi.stubEnv('STRIPE_MODE','test');expect(stripePaymentsReady()).toBe(true);});
