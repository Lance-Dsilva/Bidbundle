import { stripeMode } from "@/lib/server/stripe-mode";
import { stripePaymentsReady } from "@/lib/server/stripe-payment-readiness";
import Link from "next/link";
import type { ReactNode } from "react";

import { ProviderShell } from "@/components/layout/ProviderShell";
import { requireRole } from "@/lib/server/auth";
import { getProviderShellIdentity } from "@/lib/server/provider-overview";
import { listServicesToSchedule } from "@/lib/server/rate-card-billing";

/** Server-side gate for `/app/provider/**`. See the homeowner layout. */
export default async function ProviderLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const user = await requireRole(["provider"], "/app/provider/dashboard");
  // The chrome's own two facts — trading name and unread count — read once
  // here rather than by an API call the shell repeats on every route. Page
  // data is loaded by the page that shows it.
  const identity = await getProviderShellIdentity(user.id);
  // Residents can only save a card once the provider sets the first visit, so
  // say so on every page until it is done.
  const toSchedule = process.env.RECURRING_PLANS === "1" ? await listServicesToSchedule(user.id) : [];

  return (
    <ProviderShell userName={user.name ?? ""} identity={identity}>
      {process.env.RECURRING_PLANS === "1" && <div className="px-4 py-2"><Link className="underline" href="/app/recurring-plans">Recurring services</Link></div>}
      {toSchedule.map((service) => (
        <aside key={service.agreementId} className="mx-4 my-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950" aria-label="First service date needed">
          <span><strong>{service.title}, {service.communityName}:</strong> residents can join now. Set the first service date so they can save a card and visits can start.</span>
          <Link className="inline-flex min-h-11 items-center font-semibold underline" href="/app/recurring-plans">Set the first service date</Link>
        </aside>
      ))}
      {stripeMode() === "live" && !stripePaymentsReady() && <p role="status" className="rounded-xl border p-3">Payments are being set up. Card setup and payments will be available soon.</p>}
        {stripeMode() === "test" && process.env.STRIPE_TEST_CHECKOUT_TRIAL === "1" && (
        <aside className="mx-4 my-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950" aria-label="Payment testing">
          <strong>Sandbox beta:</strong> Try a $1 simulated payment. No real money or service booking. <Link className="font-semibold underline" href="/app/payment-test">Test a payment</Link>
        </aside>
      )}
      {children}
    </ProviderShell>
  );
}
