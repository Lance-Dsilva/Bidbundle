"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SandboxBetaBadge } from "@/components/billing/SandboxBetaBadge";

type TrialRequest = { requestId: string; requestedAt: number; signature: string };
type Result = "open" | "paid" | "pending" | "expired";
const storageKey = "bundleen.sandbox-payment-trial.v1";
export function SandboxPaymentTrial({ enabled, verified, sessionId, cancelled }: {
  enabled: boolean; verified: boolean; sessionId: string | null; cancelled: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const mutex = useRef(false);
  const trial = useRef<TrialRequest | null>(null);
  useEffect(() => {
    if (!enabled || !verified || !sessionId) return;
    const controller = new AbortController();
    setBusy(true);
    fetch(`/api/payments/sandbox-trial?session_id=${encodeURIComponent(sessionId)}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to verify the sandbox payment.");
        if (!["open", "paid", "pending", "expired"].includes(data.status)) throw new Error("Unable to verify the sandbox payment.");
        if (!controller.signal.aborted) setResult(data.status);
      }).catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to verify the sandbox payment."); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [enabled, verified, sessionId]);

  function reset() {
    trial.current = null; setResult(null); setError("");
    try { sessionStorage.removeItem(storageKey); } catch { /* In-memory retry still works. */ }
  }
  async function start() {
    if (mutex.current || busy) return;
    mutex.current = true; setBusy(true); setError("");
    try {
      if (!trial.current) {
        try {
          const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
          if (stored && typeof stored.requestId === "string" && Number.isSafeInteger(stored.requestedAt) && typeof stored.signature === "string") trial.current = stored;
        } catch { /* Private browser storage may be unavailable. */ }
        if (!trial.current) {
          const prepared = await fetch("/api/payments/sandbox-trial", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "prepare" }) });
          const attempt = await prepared.json();
          if (!prepared.ok) throw new Error(attempt.error ?? "Unable to prepare sandbox Checkout.");
          if (typeof attempt.requestId !== "string" || !Number.isSafeInteger(attempt.requestedAt) || typeof attempt.signature !== "string") throw new Error("Unable to prepare sandbox Checkout.");
          trial.current = attempt;
        }
        try { sessionStorage.setItem(storageKey, JSON.stringify(trial.current)); } catch { /* Preserve the ref for retries. */ }
      }
      const response = await fetch("/api/payments/sandbox-trial", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "checkout", ...trial.current }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to open sandbox Checkout. Retry the same trial.");
      if (data.status === "paid") { setResult("paid"); return; }
      if (data.status === "expired") { setResult("expired"); return; }
      if (data.status !== "open" || typeof data.checkoutUrl !== "string") throw new Error("Sandbox payment is pending. Check its result before starting another trial.");
      const destination = new URL(data.checkoutUrl);
      if (destination.protocol !== "https:" || destination.hostname !== "checkout.stripe.com" || destination.username || destination.password || destination.port) throw new Error("Unable to open verified sandbox Checkout.");
      window.location.assign(destination.href);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to open sandbox Checkout. Retry the same trial."); }
    finally { mutex.current = false; setBusy(false); }
  }

  return <section className="mx-auto max-w-xl space-y-5 py-8" aria-labelledby="payment-trial-title">
    <h1 id="payment-trial-title" className="text-2xl font-semibold">Try a sandbox payment <SandboxBetaBadge /></h1>
    <p><strong>$1.00 USD simulated payment.</strong> No real money is charged. This trial does not book a service, enroll you in a plan, or save a card for future service payments.</p>
    <div className="space-y-4 rounded-xl border bg-slate-50 p-4" aria-labelledby="payment-test-steps">
      <h2 id="payment-test-steps" className="font-semibold">How to test your payment</h2>
      <ol className="list-decimal space-y-3 pl-5">
        <li>Click <strong>Open simulated $1 Checkout</strong> below. Stripe opens a secure page marked <strong>Sandbox</strong>.</li>
        <li>Select <strong>Card</strong> and enter the test details below. If asked for an email, name or ZIP code, use test details such as <code>tester@example.com</code>, <strong>Test User</strong> and <strong>60601</strong>.</li>
        <li>Leave <strong>Save my information for faster checkout</strong> unchecked, then click <strong>Pay</strong> to submit the simulated payment.</li>
        <li>Wait to return here. You should see <strong>Sandbox payment verified</strong>. Your trial is complete; no service has been booked.</li>
      </ol>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border bg-white p-3 text-sm">
        <dt className="font-medium">Card number</dt><dd><code className="select-all break-words">4242 4242 4242 4242</code></dd>
        <dt className="font-medium">Expiry</dt><dd><code>12/34</code> (or any future date)</dd>
        <dt className="font-medium">CVC</dt><dd><code>123</code> (any three digits)</dd>
      </dl>
      <p className="text-sm"><strong>Use test details only.</strong> Do not enter your real card or bank details.</p>
      <p className="text-sm">Closed Checkout by mistake? Reopen the same trial. If a request fails, choose <strong>Retry the same trial</strong>. If the result is pending, refresh this page before starting another trial.</p>
    </div>
    {!verified ? <p role="status">Verify your account email before trying this payment.</p> : !enabled ? <p role="status">The sandbox payment trial is not available yet. Please try again later.</p> : <>
      {cancelled && !result ? <p role="status">Checkout was closed. You can reopen the same trial below.</p> : null}
      {result === "paid" ? <p role="status" className="rounded-xl bg-emerald-50 p-4">Sandbox payment verified: simulated $1.00 USD paid successfully. No real money was charged and no service was booked.</p> : null}
      {result === "pending" ? <p role="status">Your sandbox payment is still pending. Refresh this page to check its result.</p> : null}
      {result === "open" ? <p role="status">This sandbox Checkout has not been completed.</p> : null}
      {result === "expired" ? <p role="status">This sandbox Checkout expired. You can start a new trial.</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <div className="flex flex-wrap gap-3">
        {result !== "paid" && result !== "expired" && result !== "pending" ? <button type="button" className="rounded-xl bg-teal-700 px-5 py-3 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-wait disabled:opacity-60" disabled={busy} onClick={start}>{busy ? "Checking sandbox payment…" : error ? "Retry the same trial" : "Open simulated $1 Checkout"}</button> : null}
        {(result === "paid" || result === "expired" || error) ? <button type="button" className="rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60" disabled={busy} onClick={reset}>Start a new trial</button> : null}
      </div>
    </>}
    <Link href="/app">Back to the app</Link>
  </section>;
}
