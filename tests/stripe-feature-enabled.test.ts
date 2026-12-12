import {afterEach,expect,it,vi} from 'vitest';
import {stripeFeatureEnabled} from '@/lib/server/stripe-feature-enabled';
import {sandboxTrialEnabled} from '@/lib/server/stripe-sandbox-trial';
afterEach(()=>vi.unstubAllEnvs());
it('preserves individual test flags',()=>{vi.stubEnv('STRIPE_MODE','test');vi.stubEnv('STRIPE_TEST_CONNECT','1');vi.stubEnv('STRIPE_TEST_PAYMENTS','0');expect(stripeFeatureEnabled('CONNECT')).toBe(true);expect(stripeFeatureEnabled('PAYMENTS')).toBe(false);});
it('requires complete live readiness and ignores obsolete test flags',()=>{
 vi.stubEnv('STRIPE_MODE','live');vi.stubEnv('STRIPE_PAYMENTS_ENABLED','0');vi.stubEnv('STRIPE_TEST_PAYMENTS','1');expect(stripeFeatureEnabled('PAYMENTS')).toBe(false);
 for(const [key,value] of Object.entries({STRIPE_PAYMENTS_ENABLED:'1',NEXT_PUBLIC_STRIPE_MODE:'live',STRIPE_SECRET_KEY:'sk_live_fixture',NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'pk_live_fixture',STRIPE_WEBHOOK_SECRET:'whsec_platform',STRIPE_CONNECT_WEBHOOK_SECRET:'whsec_connect'}))vi.stubEnv(key,value);
 vi.stubEnv('STRIPE_TEST_PAYMENTS','0');for(const feature of ['PAYMENTS','CONNECT','REFUNDS','CARD_SETUP'] as const)expect(stripeFeatureEnabled(feature)).toBe(true);
});
it('never enables sandbox hosted checkout in live mode',()=>{vi.stubEnv('STRIPE_MODE','live');vi.stubEnv('STRIPE_TEST_CHECKOUT_TRIAL','1');expect(sandboxTrialEnabled()).toBe(false);});
