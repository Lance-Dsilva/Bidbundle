import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { PaymentRecovery } from "@/components/billing/PaymentRecovery";
import { SandboxBetaBadge } from "@/components/billing/SandboxBetaBadge";
import { paymentCopy } from "@/lib/payment-mode-copy";
import { stripeMode } from "@/lib/server/stripe-mode";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function PaymentRecoveryPage({ params }: { params: Promise<{ visitId: string }> }) {
  if (!stripeFeatureEnabled("PAYMENTS")) notFound();
  const { visitId } = await params;
  const user = await requireRole(["homeowner"], `/app/homeowner/billing/payments/${encodeURIComponent(visitId)}`);
  const payment = await db.stripeTestPayment.findUnique({ where: { visitId }, select: { stripeMode: true, residentUserId: true, amountCents: true, currency: true } });
  if (!payment || payment.stripeMode !== stripeMode() || payment.residentUserId !== user.id) notFound();
  return <div className="space-y-6"><Link href="/app/homeowner/billing">Back to payment history</Link><h1 className="bb-page-heading">{paymentCopy(stripeMode()).visitPaymentHeading} <SandboxBetaBadge /></h1>
    <p>{paymentCopy(stripeMode()).visitPaymentNote}</p>
    <PaymentRecovery visitId={visitId} amountCents={payment.amountCents} currency={payment.currency} />
  </div>;
}
