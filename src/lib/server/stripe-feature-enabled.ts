import 'server-only';
import { stripeMode } from '@/lib/server/stripe-mode';
import { stripePaymentsReady } from '@/lib/server/stripe-payment-readiness';

/** Legacy test flags remain test-only; configured live payments use one explicit gate. */
export function stripeFeatureEnabled(feature: 'PAYMENTS' | 'REFUNDS' | 'CONNECT' | 'CARD_SETUP' | 'TRANSFERS' | 'WEBHOOK_INTAKE'): boolean {
  return stripeMode() === 'live' ? stripePaymentsReady() : process.env[`STRIPE_TEST_${feature}`] === '1';
}
