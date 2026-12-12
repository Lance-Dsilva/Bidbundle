import { pathToFileURL } from 'node:url';

// Configuration validation only: never contact Stripe or print secret values.
export function verifyStripeMode(env = process.env) {
  for (const name of ['STRIPE_MODE', 'NEXT_PUBLIC_STRIPE_MODE']) {
    if (env[name] && !['test', 'live'].includes(env[name])) throw new Error(`${name} must be test or live.`);
  }
  const mode = env.STRIPE_MODE || 'test';
  if ((env.NEXT_PUBLIC_STRIPE_MODE || 'test') !== mode) throw new Error('Server and browser Stripe modes must match; rebuild after changing public configuration.');
  if (mode === 'live') {
    if (!['0', '1'].includes(env.STRIPE_PAYMENTS_ENABLED)) throw new Error('Set STRIPE_PAYMENTS_ENABLED explicitly to 0 or 1 for live mode.');
    for (const name of Object.keys(env)) {
      if ((name.startsWith('STRIPE_TEST_') || ['RECURRING_PLANS', 'RECURRING_TEST_PAYMENTS', 'HOA_REVENUE_SHARE', 'REFERRAL_CREDITS', 'VERIFY_STRIPE_BETA_RELEASE'].includes(name)) && env[name] === '1') throw new Error(`${name} must be disabled in live mode.`);
    }
    // A disabled live deployment is a setup screen, never a payment processor.
    if (env.STRIPE_PAYMENTS_ENABLED === '0') return;
  }
  const active = mode === 'live' || ['STRIPE_TEST_CONNECT', 'STRIPE_TEST_CARD_SETUP', 'STRIPE_TEST_PAYMENTS', 'STRIPE_TEST_TRANSFERS', 'STRIPE_TEST_REFUNDS', 'STRIPE_TEST_WEBHOOK_INTAKE', 'STRIPE_TEST_CHECKOUT_TRIAL', 'RECURRING_TEST_PAYMENTS'].some(name => env[name] === '1');
  const keyRules = [
    ['STRIPE_SECRET_KEY', new RegExp(`^(sk|rk)_${mode}_[A-Za-z0-9]+$`)],
    ['NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', new RegExp(`^pk_${mode}_[A-Za-z0-9]+$`)],
  ];
  for (const [name, pattern] of keyRules) {
    const required = name === 'STRIPE_SECRET_KEY' ? active : mode === 'live';
    // Hosted Checkout/Connect need no browser key. Embedded test forms already
    // disable themselves when this optional key is absent. Validate if supplied.
    if ((required || env[name]) && !pattern.test(env[name] || '')) throw new Error(`${name} must match the configured Stripe mode.`);
  }
  if (mode === 'live') {
    for (const name of ['STRIPE_WEBHOOK_SECRET', 'STRIPE_CONNECT_WEBHOOK_SECRET']) {
      if (!/^whsec_[A-Za-z0-9]+$/.test(env[name] || '')) throw new Error(`${name} is required for live mode.`);
    }
    for (const name of ['RECURRING_PLANS', 'RECURRING_TEST_PAYMENTS', 'HOA_REVENUE_SHARE', 'REFERRAL_CREDITS', 'STRIPE_TEST_CHECKOUT_TRIAL', 'VERIFY_STRIPE_BETA_RELEASE']) {
      if (env[name] === '1') throw new Error(`${name} must be disabled before live activation.`);
    }
    // No environment override: additive live IDs alone do not isolate saved
    // cards, consent, historical payments and queued financial work.
    throw new Error('Live activation is blocked until mode-scoped payment provenance is implemented and reviewed.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { verifyStripeMode(); console.log('Stripe mode configuration verified.'); }
  catch (error) { console.error(`Release blocked: ${error.message}`); process.exitCode = 1; }
}
