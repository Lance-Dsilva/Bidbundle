"use client";

import { useState } from "react";

/** One home's access notes for a Bundleen admin (#142). Nothing loads until asked, and each look is recorded. */
export function AdminAccessNotes({ communityId, unitId }: { communityId: string; unitId: string }) {
  const [notes, setNotes] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function show() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/communities/${communityId}/units/${unitId}/access-notes`, { method: "POST", credentials: "same-origin" });
      const result = (await response.json().catch(() => null)) as { accessNotes?: string | null; error?: string } | null;
      if (!response.ok || !result) throw new Error(result?.error ?? "Something went wrong. Please try again.");
      setNotes(result.accessNotes ?? null);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Access notes" className="mt-3 border-t pt-3 text-[11px]" style={{ borderColor: "var(--line)", color: "var(--ink-700)" }}>
      <p className="font-semibold">Access notes (gate codes, pets, parking)</p>
      {notes === undefined ? (
        <>
          <p className="mt-1" style={{ color: "var(--muted)" }}>Private to the resident and their provider. Your name and the time are recorded when you open them.</p>
          <button className="mt-2 h-9 rounded-lg border px-3 text-xs font-semibold disabled:opacity-60" style={{ borderColor: "var(--line)", color: "var(--teal-800)" }} disabled={busy} onClick={() => void show()} type="button">
            {busy ? "Opening…" : "Show access notes"}
          </button>
        </>
      ) : (
        <>
          <p className="mt-1 whitespace-pre-wrap text-xs">{notes ?? "This home has no access notes."}</p>
          <button className="mt-2 h-9 rounded-lg border px-3 text-xs font-semibold" style={{ borderColor: "var(--line)", color: "var(--ink-700)" }} onClick={() => setNotes(undefined)} type="button">Hide</button>
        </>
      )}
      {error ? <p role="alert" className="mt-2 text-red-700">{error}</p> : null}
    </section>
  );
}
