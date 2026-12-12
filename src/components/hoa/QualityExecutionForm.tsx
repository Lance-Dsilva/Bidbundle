"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SandboxBetaBadge } from "@/components/billing/SandboxBetaBadge";
import { paymentCopy, publicPaymentMode } from "@/lib/payment-mode-copy";
export function QualityExecutionForm({ claimId, resolution, operationId, amountCents }: { claimId: string; resolution: string; operationId: string | null; amountCents: number | null }) {
  const router = useRouter();
  const lock = useRef(false);
  const [attempt, setAttempt] = useState<{ operationId: string; amountCents: number } | null>(null);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState<string | null>(null);
  const [enteredAmount, setEnteredAmount] = useState("");
  const refund = resolution === "refund_pending";
  // Refreshed server props take precedence over an unconfirmed local attempt.
  const fixedAmount = operationId ? amountCents : amountCents ?? attempt?.amountCents ?? null;
  const needsReview = refund && operationId !== null && (amountCents === null || !Number.isSafeInteger(amountCents) || amountCents < 1);
  return <form className="space-y-3" onSubmit={async event => {
    event.preventDefault(); if (lock.current || needsReview) return;
    const form = new FormData(event.currentTarget);
    lock.current = true; setBusy(true); setMessage(null);
    try {
      let refundAttempt = attempt;
      if (refund) {
        const requested = fixedAmount ?? Number(enteredAmount) * 100;
        const amount = Math.round(requested);
        if (!Number.isSafeInteger(amount) || amount < 1 || Math.abs(requested - amount) > 0.000001) throw new Error("Enter a positive USD amount with at most two decimal places.");
        refundAttempt = operationId ? { operationId, amountCents: amount } : attempt ?? { operationId: crypto.randomUUID(), amountCents: amount };
        setAttempt(refundAttempt);
      }
      const payload = refund ? { action: "refund", operationId: refundAttempt!.operationId, amountCents: refundAttempt!.amountCents, note: form.get("note") } : { action: "redo", serviceDate: new Date(String(form.get("date"))).toISOString(), note: form.get("note") };
      const response = await fetch(`/api/admin/quality/${encodeURIComponent(claimId)}/execute`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(payload) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "The operation is pending or needs review. Retry the same request.");
      setMessage(result.executed ? "The refund and required reversal are complete." : refund ? "Refund processing remains pending. The claim stays open until reconciliation finishes." : "A no-charge redo is scheduled. The original visit and payment are preserved."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to execute resolution."); }
    finally { lock.current = false; setBusy(false); }
  }}>
    {refund && <p><SandboxBetaBadge /> {paymentCopy(publicPaymentMode()).refundNote}</p>}
    <p>{refund ? "Refund the original payer. This amount is the agreed resolution for this claim; it cannot exceed the remaining paid balance." : "Schedule a separate redo at no additional charge."}</p>
    {refund ? <label className="block">Refund amount (USD)<input name="amount" type="number" min="0.01" step="0.01" required className="bb-input" value={fixedAmount === null ? enteredAmount : (fixedAmount / 100).toFixed(2)} onChange={event => setEnteredAmount(event.target.value)} disabled={busy || fixedAmount !== null || needsReview} /></label> : <label className="block">Redo date and time<input name="date" type="datetime-local" required className="bb-input" disabled={busy} /></label>}
    {needsReview && <p role="alert">The approved refund amount is unavailable. Billing review is required before retrying.</p>}
    <label className="block">Approval note<textarea name="note" required minLength={10} maxLength={2000} className="bb-input w-full" disabled={busy || needsReview} /></label>
    <button className="bb-btn bb-btn-primary min-h-11" disabled={busy || needsReview}>{busy ? "Processing…" : refund ? operationId || attempt ? "Retry approved refund" : "Execute approved refund" : "Schedule no-charge redo"}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
