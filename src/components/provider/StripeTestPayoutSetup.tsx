"use client";
import { useEffect, useRef, useState } from "react";
import { SandboxBetaBadge } from "@/components/billing/SandboxBetaBadge";
import { paymentCopy, publicPaymentMode } from "@/lib/payment-mode-copy";

const copy = paymentCopy(publicPaymentMode());

const labels: Record<string, string> = { not_connected: "Not connected", pending: "Setup incomplete or under review", active: copy.payoutsActive, restricted: "More information is required by Stripe" };
export function StripeTestPayoutSetup() {
  const [enabled, setEnabled] = useState(false); const [status, setStatus] = useState("not_connected");
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [businessCountryConfirmed, setBusinessCountryConfirmed] = useState(false);
  const inFlight = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/provider/payout-setup", { signal: controller.signal, cache: "no-store" }).then(async (response) => {
      if (!response.ok) return;
      const result = await response.json();
      if (!controller.signal.aborted) { setEnabled(result.enabled === true); setStatus(result.status ?? "not_connected"); }
    }).catch(() => {});
    return () => controller.abort();
  }, []);
  if (!enabled) return null;
  return <section className="bb-card bb-card-pad space-y-3">
    <h2 className="bb-card-title">{copy.payoutSetupHeading} <SandboxBetaBadge /></h2>
    <p className="text-sm">{copy.payoutSetupNote}</p>
    <p role="status" className="text-sm font-semibold">{labels[status] ?? "Status unavailable"}</p>
    {status === "not_connected" && <label className="flex gap-3 text-sm"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={businessCountryConfirmed} disabled={busy} onChange={event => setBusinessCountryConfirmed(event.target.checked)} /><span>My business is based in the United States. This sandbox setup currently supports US-based businesses.</span></label>}
    <button type="button" className="bb-btn bb-btn-primary min-h-11" disabled={busy || status === "not_connected" && !businessCountryConfirmed} onClick={async () => {
      if (inFlight.current || status === "not_connected" && !businessCountryConfirmed) return;
      inFlight.current = true; setBusy(true); setError(null);
      try {
        const response = await fetch("/api/provider/payout-setup", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(status === "not_connected" ? { businessCountry: "US" } : {}) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Payout setup unavailable.");
        const url = new URL(result.url);
        if (url.protocol !== "https:" || url.hostname !== "connect.stripe.com") throw new Error("Payout setup unavailable.");
        window.location.assign(url.toString());
      } catch (caught) { setError(caught instanceof Error ? caught.message : "Payout setup unavailable."); }
      finally { inFlight.current = false; setBusy(false); }
    }}>{busy ? "Opening Stripe…" : status === "not_connected" ? copy.payoutSetupStart : "Continue in Stripe"}</button>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </section>;
}
