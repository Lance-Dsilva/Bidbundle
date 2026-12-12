import { stripeMode } from "@/lib/server/stripe-mode";
import { stripePaymentsReady } from "@/lib/server/stripe-payment-readiness";
import Link from "next/link";
import type { ReactNode } from "react";

import { HomeownerShell } from "@/components/layout/HomeownerShell";
import { requireRole } from "@/lib/server/auth";
import { countUnreadMessages } from "@/lib/server/conversations";

/**
 * Server-side gate for `/app/homeowner/**`.
 *
 * This is the real check. Middleware may have already turned the request away,
 * but it runs on an unverified optimistic path, so the session is read again
 * here — where it can be trusted — before any homeowner UI is rendered.
 */
export default async function HomeownerLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const user = await requireRole(["homeowner"], "/app/homeowner/dashboard");
  // The chrome's one number, read once here rather than by an API call the
  // shell repeats on every route. Page data is loaded by the page that shows it.
  const unreadMessages = await countUnreadMessages(user.id);

  return (
    <HomeownerShell userName={user.name ?? ""} unreadMessages={unreadMessages}>
      {process.env.RECURRING_PLANS === "1" && <div className="px-4 py-2"><Link className="underline" href="/app/recurring-plans">Recurring services</Link></div>}
      {stripeMode() === "live" && !stripePaymentsReady() && <p role="status" className="rounded-xl border p-3">Payments are being set up. Card setup and payments will be available soon.</p>}
        {stripeMode() === "test" && process.env.STRIPE_TEST_CHECKOUT_TRIAL === "1" && (
        <aside className="mx-4 my-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950" aria-label="Payment testing">
          <strong>Sandbox beta:</strong> Try a $1 simulated payment. No real money or service booking. <Link className="font-semibold underline" href="/app/payment-test">Test a payment</Link>
        </aside>
      )}
      {children}
    </HomeownerShell>
  );
}
