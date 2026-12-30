import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
const live = { STRIPE_PAYMENTS_ENABLED:'1', STRIPE_MODE:'live', NEXT_PUBLIC_STRIPE_MODE:'live', STRIPE_SECRET_KEY:'sk_live_fixture', NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'pk_live_fixture', STRIPE_WEBHOOK_SECRET:'whsec_platform', STRIPE_CONNECT_WEBHOOK_SECRET:'whsec_connect' };
function check(env: Record<string,string | undefined>) {
 return spawnSync(process.execPath,['scripts/verify-stripe-mode.mjs'],{encoding:'utf8',env:{NODE_ENV:'test',...env}});
}
describe('Stripe release mode guard',()=>{
 it('allows inactive default test mode with no keys',()=>expect(check({}).status).toBe(0));
 it('allows explicitly enabled live configuration only with matching credentials and both webhooks',()=>expect(check(live).status).toBe(0));
 it('allows hosted sandbox payments without a browser key',()=>expect(check({STRIPE_TEST_PAYMENTS:'1',STRIPE_TEST_CONNECT:'1',STRIPE_TEST_CHECKOUT_TRIAL:'1',STRIPE_SECRET_KEY:'sk_test_fixture'}).status).toBe(0));
 it('allows embedded sandbox forms to remain unavailable without a browser key',()=>expect(check({STRIPE_TEST_CARD_SETUP:'1',STRIPE_SECRET_KEY:'sk_test_fixture'}).status).toBe(0));
 it('allows active matching test configuration',()=>expect(check({STRIPE_TEST_PAYMENTS:'1',STRIPE_SECRET_KEY:'rk_test_fixture',NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'pk_test_fixture'}).status).toBe(0));
 it.each(['STRIPE_MODE','NEXT_PUBLIC_STRIPE_MODE','STRIPE_SECRET_KEY','NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY','STRIPE_WEBHOOK_SECRET','STRIPE_CONNECT_WEBHOOK_SECRET'])('blocks missing live %s',name=>{expect(check({...live,[name]:''}).status).toBe(1);});
 it('allows live monthly billing, and still builds when payments are switched off',()=>{
  expect(check({...live,RECURRING_PLANS:'1'}).status).toBe(0);
  expect(check({...live,RECURRING_PLANS:'1',STRIPE_PAYMENTS_ENABLED:'0'}).status).toBe(0);
 });
 it.each(['RECURRING_TEST_PAYMENTS','HOA_REVENUE_SHARE', 'REFERRAL_CREDITS','STRIPE_TEST_CHECKOUT_TRIAL','VERIFY_STRIPE_BETA_RELEASE'])('blocks live with %s',name=>expect(check({...live,[name]:'1'}).status).toBe(1));
 it.each([{STRIPE_MODE:'LIVE'},{NEXT_PUBLIC_STRIPE_MODE:'live'},{STRIPE_TEST_PAYMENTS:'1'},{STRIPE_SECRET_KEY:'sk_live_fixture'},{...live,STRIPE_SECRET_KEY:'sk_test_privatevalue'},{...live,NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'pk_test_privatevalue'}])('fails closed without disclosing values',env=>{
  const result=check(env);expect(result.status).toBe(1);expect(result.stdout+result.stderr).not.toContain('privatevalue');
 });
});

it('allows an explicitly disabled live setup with no credentials',()=>expect(check({STRIPE_MODE:'live',NEXT_PUBLIC_STRIPE_MODE:'live',STRIPE_PAYMENTS_ENABLED:'0'}).status).toBe(0));
it('blocks disabled live mode with a sandbox feature still enabled',()=>expect(check({STRIPE_MODE:'live',NEXT_PUBLIC_STRIPE_MODE:'live',STRIPE_PAYMENTS_ENABLED:'0',STRIPE_TEST_PAYMENTS:'1'}).status).toBe(1));

it('blocks even disabled live deployment with mixed-mode referral credits enabled',()=>expect(check({STRIPE_MODE:'live',NEXT_PUBLIC_STRIPE_MODE:'live',STRIPE_PAYMENTS_ENABLED:'0',REFERRAL_CREDITS:'1'}).status).toBe(1));
