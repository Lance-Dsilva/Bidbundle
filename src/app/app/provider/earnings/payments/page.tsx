import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/server/auth";
import { listProviderTestPayments } from "@/lib/server/stripe-test-payment-history";
import { PaymentHistory } from "@/components/billing/PaymentHistory";
import { SandboxBetaBadge } from "@/components/billing/SandboxBetaBadge";
import { paymentCopy } from "@/lib/payment-mode-copy";
import { stripeMode } from "@/lib/server/stripe-mode";
export const dynamic = "force-dynamic";
export default async function ProviderPaymentHistory({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  if (!stripeFeatureEnabled("PAYMENTS")) notFound();
  const user = await requireRole(["provider"], "/app/provider/earnings/payments");
  const { after } = await searchParams;
  const history = await listProviderTestPayments(user.id, typeof after === "string" ? after : undefined);
  return <div className="space-y-5"><Link href="/app/provider/earnings">Back to earnings</Link><h1 className="bb-page-heading">{paymentCopy(stripeMode()).providerHistoryHeading} <SandboxBetaBadge /></h1>
    <p>{paymentCopy(stripeMode()).providerHistoryNote}</p>
    <PaymentHistory mode={stripeMode()} history={history} audience="provider" baseHref="/app/provider/earnings/payments" /></div>;
}
