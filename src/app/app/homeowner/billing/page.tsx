import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { stripePaymentsReady } from "@/lib/server/stripe-payment-readiness";
import { notFound } from "next/navigation";
import { SandboxBetaBadge } from "@/components/billing/SandboxBetaBadge";
import { paymentCopy } from "@/lib/payment-mode-copy";
import { stripeMode } from "@/lib/server/stripe-mode";
import { requireRole } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { getVisitBillingOffer } from "@/lib/server/visit-billing-consent";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { ResidentBillingCard } from "@/components/billing/ResidentBillingCard";
import { PaymentHistory } from "@/components/billing/PaymentHistory";
import { listResidentTestPayments } from "@/lib/server/stripe-test-payment-history";

export const dynamic = "force-dynamic";

export default async function ResidentBillingPage({ searchParams }: { searchParams: Promise<{ after?: string }> }) {
  if (stripeMode() === "live" && !stripePaymentsReady()) {
    await requireRole(["homeowner"], "/app/homeowner/billing");
    return <section><h1 className="bb-page-heading">Service payments</h1><p role="status" className="bb-page-subtitle">Payments are being set up. Card setup and payments will be available soon.</p></section>;
  }
  const setupEnabled = stripeFeatureEnabled("CARD_SETUP");
  const paymentsEnabled = stripeFeatureEnabled("PAYMENTS");
  if (!setupEnabled && !paymentsEnabled) notFound();
  const user = await requireRole(["homeowner"], "/app/homeowner/billing");
  const { after } = await searchParams;
  const history = paymentsEnabled ? await listResidentTestPayments(user.id, typeof after === "string" ? after : undefined) : null;
  const visits = setupEnabled ? await db.serviceVisit.findMany({
    where: { billingPayerUserId: user.id, occurrence: { agreement: { stripeMode: stripeMode(), status: "active", request: { kind: "optional_group", stripeTestEnrollmentRequired: false } } } },
    select: { occurrence: { select: { agreementId: true, agreement: { select: { request: { select: { title: true } } } } } } },
    distinct: ["occurrenceId"],
  }) : [];
  const agreements = [...new Map(visits.map(({ occurrence }) => [occurrence.agreementId, occurrence])).values()];
  const offers = await Promise.all(agreements.map(async ({ agreementId, agreement }) => {
    try {
      const offer = await getVisitBillingOffer(user.id, agreementId);
      const initialCard = offer.acceptedAt ? await db.stripeTestCard.findFirst({
        where: { stripeMode: stripeMode(), agreementId, payerUserId: user.id, consent: { termsToken: offer.termsToken } },
        select: { brand: true, last4: true },
      }) : null;
      return { agreementId, title: agreement.request.title, offer, initialCard };
    } catch (error) {
      if (error instanceof HoaWorkflowError && error.status === 404) return null;
      throw error;
    }
  }));
  return <div className="space-y-6">
    <h1 className="bb-page-heading">Service payments <SandboxBetaBadge /></h1>
    <p className="bb-page-subtitle">{paymentCopy(stripeMode()).residentBillingNote}</p>
    {history && <><h2 className="text-lg font-semibold">Payment history</h2><PaymentHistory mode={stripeMode()} history={history} audience="resident" baseHref="/app/homeowner/billing" /></>}
    {setupEnabled && <h2 className="text-lg font-semibold">Payment setup</h2>}
    {offers.filter((item) => item !== null).map((item) => <ResidentBillingCard key={item.agreementId} {...item} />)}
    {setupEnabled && offers.every((item) => item === null) && <p>No services need payment setup.</p>}
  </div>;
}
