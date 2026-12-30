import Link from "next/link";

import type { ProviderOverview } from "@/lib/server/provider-overview";

const STATUS = { to_do: "To do", in_review: "Bundleen is reviewing it", done: "Done" } as const;

/** Tells a new provider what is left before they can bid and be paid. Hidden once everything is done. */
export function ProviderSetupCard({ accountStatus, setup }: Pick<ProviderOverview, "accountStatus" | "setup">) {
  if (accountStatus === "suspended") return null;
  const steps = [
    { key: "license", title: "Upload your business license or registration", status: setup.license, href: "/app/provider/profile#credential-documents", action: "Add license" },
    { key: "insurance", title: "Upload your liability insurance certificate", status: setup.insurance, href: "/app/provider/profile#credential-documents", action: "Add insurance" },
    { key: "papers", title: "Sign the provider agreement, and send your workers’ compensation certificate and Form W-9", status: setup.papers, href: null, action: null },
    ...(setup.payouts ? [{ key: "payouts", title: "Connect a bank account to be paid", status: setup.payouts, href: "/app/provider/profile#payout-setup", action: "Set up payouts" }] : []),
  ];
  const documentsDone = setup.license === "done" && setup.insurance === "done";
  if (accountStatus === "active" && steps.every((step) => step.status === "done")) return null;
  return (
    <section aria-labelledby="provider-setup-title" className="mb-5 rounded-[18px] border border-[var(--border-warm)] bg-[var(--bg-card)] p-5">
      <h2 id="provider-setup-title" className="text-base font-semibold text-[var(--ink-900)]">Get ready to work with communities</h2>
      <p className="mt-1 text-sm leading-6 text-[var(--ink-500)]">
        {accountStatus === "active" && documentsDone
          ? "You can bid now. Finish the steps below so Bundleen can present you to residents and pay you after completed visits."
          : "Bundleen reviews your documents and activates your account. You can bid after that."}
      </p>
      <ul className="mt-3 divide-y divide-[var(--border-warm)]">
        {steps.map((step) => (
          <li key={step.key} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--ink-900)]">{step.title}</p>
              <p className="text-xs text-[var(--ink-500)]">{step.href || step.status === "done" ? STATUS[step.status] : "Bundleen sends you the agreement by email. You can ask at support@bundleen.com."}</p>
            </div>
            {step.status === "to_do" && step.href && <Link className="inline-flex min-h-11 items-center rounded-lg bg-[var(--teal-800)] px-4 text-sm font-semibold text-white" href={step.href}>{step.action}</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}
