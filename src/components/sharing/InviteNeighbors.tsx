"use client";
import { useEffect, useState } from "react";
import { InviteShare } from "@/components/sharing/InviteShare";
import type { NeighborInvite } from "@/lib/neighbor-invite";

/** Shown to a resident who joined: their own invite link, and how many homes joined from it (#120). */
export function InviteNeighbors({ requestId }: { requestId: string }) {
  const path = `/api/hoa/requests/${encodeURIComponent(requestId)}/neighbor-invite`;
  const [status, setStatus] = useState<{ available: boolean; joinedFromLink: number } | null>(null);
  const [invite, setInvite] = useState<NeighborInvite | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    // An extra on the page: if it cannot load, the service itself still works.
    void (async () => {
      try {
        const response = await fetch(path, { credentials: "same-origin" });
        const next = response.ok ? await response.json() : null;
        if (current && next) setStatus(next);
      } catch { /* The invite stays hidden. */ }
    })();
    return () => { current = false; };
  }, [path]);

  if (!status || (!status.available && !status.joinedFromLink)) return null;

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(path, { method: "POST", credentials: "same-origin" });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.url) throw new Error(result?.error ?? "Your invite link is not available. Please try again.");
      setInvite(result);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const count = status.joinedFromLink;
  return (
    <section aria-label="Invite neighbors" className="mt-3 rounded-lg bg-[var(--teal-50)] p-3">
      {count > 0 ? <p className="text-sm font-semibold text-[var(--teal-800)]">{count === 1 ? "1 neighbor" : `${count} neighbors`} joined from your link.</p> : null}
      {status.available && !invite ? (
        <button type="button" className={`${count > 0 ? "mt-2 " : ""}min-h-11 rounded-xl bg-[var(--teal-800)] px-4 text-xs font-semibold text-white disabled:opacity-60`} disabled={busy} onClick={() => void open()}>
          {busy ? "Preparing your link…" : "Invite neighbors"}
        </button>
      ) : null}
      {invite ? <InviteShare message={invite.message} url={invite.url} subject={`Join ${invite.service.toLowerCase()} in our community`} /> : null}
      {error ? <p role="alert" className="mt-2 text-xs text-red-700">{error}</p> : null}
    </section>
  );
}
