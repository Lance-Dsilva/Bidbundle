"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/** The provider picks the day they come back, inside the 48 hours (#132). */
export function ProviderFixForm({ claimId, days }: { claimId: string; days: Array<{ value: string; label: string }> }) {
  const router = useRouter(), lock = useRef(false);
  const [busy, setBusy] = useState(false), [message, setMessage] = useState<string | null>(null), [done, setDone] = useState(false);
  return <form className="space-y-3" onSubmit={async event => {
    event.preventDefault(); if (lock.current) return;
    const fixDate = new FormData(event.currentTarget).get("fixDate");
    lock.current = true; setBusy(true); setMessage(null);
    try {
      const response = await fetch(`/api/provider/quality/${encodeURIComponent(claimId)}`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fixDate }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Unable to save.");
      setDone(true); setMessage("Scheduled. We told the resident. Mark the visit complete in your schedule when it is done."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save."); }
    finally { lock.current = false; setBusy(false); }
  }}>
    {!done && <><label className="block">Day you will come back<select name="fixDate" className="bb-input w-full" disabled={busy}>{days.map(day => <option key={day.value} value={day.value}>{day.label}</option>)}</select></label>
      <button className="bb-btn bb-btn-primary min-h-11" disabled={busy}>{busy ? "Saving…" : "Schedule the fix"}</button></>}
    {message && <p role="status">{message}</p>}
  </form>;
}
