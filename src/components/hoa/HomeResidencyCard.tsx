"use client";

import { useState } from "react";

import { HomeResidencyFields, homeResidencyInput } from "@/components/hoa/HomeResidencyFields";
import type { HomeResidency } from "@/lib/home-residency";

async function send(communityId: string, method: "POST" | "DELETE", body?: unknown) {
  const response = await fetch(`/api/hoa/communities/${encodeURIComponent(communityId)}/my-home`, {
    method, credentials: "same-origin", ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(result?.error ?? "Something went wrong. Please try again.");
  }
}

/** Asks an HOA resident once whether they own or rent, and lets them say they moved out (#144). */
export function HomeResidencyCard({ communityId, residency, onChanged }: Readonly<{ communityId: string; residency: HomeResidency | null; onChanged: () => void }>) {
  const [choice, setChoice] = useState<HomeResidency | null>(residency);
  const [saved, setSaved] = useState(residency);
  const [editing, setEditing] = useState(residency === null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>, done: () => void) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      done();
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const quiet = "min-h-11 rounded-xl border px-4 text-xs font-semibold text-[var(--ink-900)] disabled:opacity-60";

  return (
    <section aria-label="Your home" className="mt-4 rounded-xl border p-4" style={{ borderColor: "var(--line)" }}>
      {editing ? (
        <form onSubmit={(event) => {
          event.preventDefault();
          const input = homeResidencyInput(new FormData(event.currentTarget));
          void run(() => send(communityId, "POST", input), () => { setSaved(input.residency); setEditing(false); });
        }}>
          <HomeResidencyFields value={choice} onChange={setChoice} disabled={busy} />
          {saved === null ? <p className="mt-1 text-xs text-[var(--muted)]">Answer once to join services here.</p> : null}
          <button type="submit" disabled={busy || !choice} className="mt-3 min-h-11 rounded-xl bg-[var(--teal-800)] px-4 text-xs font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : "Save"}</button>
        </form>
      ) : leaving ? (
        <>
          <p className="text-sm font-semibold text-[var(--ink-900)]">Have you moved out of this home?</p>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
            Your membership here ends now. Services you joined are cancelled and your saved entry notes are deleted. You pay only for completed visits.
            One-time jobs already booked are not cancelled, so tell your HOA manager about those. Whoever moves in signs up separately.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} className="min-h-11 rounded-xl bg-red-700 px-4 text-xs font-semibold text-white disabled:opacity-60" onClick={() => void run(() => send(communityId, "DELETE"), () => setLeaving(false))}>Yes, I moved out</button>
            <button type="button" disabled={busy} className={quiet} style={{ borderColor: "var(--line)" }} onClick={() => setLeaving(false)}>Keep my membership</button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-[var(--ink-900)]">{saved === "rent" ? "You rent this home." : "You own this home."}</p>
          <button type="button" className={quiet} style={{ borderColor: "var(--line)" }} onClick={() => setEditing(true)}>Change</button>
          <button type="button" className={quiet} style={{ borderColor: "var(--line)" }} onClick={() => setLeaving(true)}>I moved out</button>
        </div>
      )}
      {error ? <p role="alert" className="mt-2 text-xs text-red-700">{error}</p> : null}
    </section>
  );
}
