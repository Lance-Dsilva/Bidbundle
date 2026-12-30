"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { SectionCard } from "@/components/admin/AdminPrimitives";
import { lastDayOfTerm, paperDate, PAPERS, type PaperKind, type SignedPaperView } from "@/lib/signed-papers";

type Owner = { providerUserId: string; communities: { id: string; name: string }[] } | { communityId: string };

const input = "mt-1 block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3 text-sm";
const button = "min-h-11 rounded-xl px-4 text-xs font-semibold disabled:opacity-60";

/** Records papers signed outside the app (#146). The server repeats every rule. */
export function SignedPapers({ owner, papers }: Readonly<{ owner: Owner; papers: SignedPaperView[] }>) {
  const router = useRouter();
  const forProvider = "providerUserId" in owner;
  const kinds: PaperKind[] = forProvider ? ["provider_agreement", "hoa_promise", "workers_comp", "w9"] : ["hoa_agreement"];
  const [adding, setAdding] = useState<PaperKind | null>(null);
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function send(url: string, init: RequestInit) {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, { credentials: "same-origin", ...init });
      const result = (await response.json().catch(() => null)) as { error?: string; fieldErrors?: Record<string, string | string[]> } | null;
      if (!response.ok) throw new Error(Object.values(result?.fieldErrors ?? {}).flat()[0] ?? result?.error ?? "Something went wrong. Please try again.");
      setAdding(null);
      setRemoving(null);
      router.refresh();
    } catch (caught) {
      setMessage((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function open(kind: PaperKind) {
    setAdding(kind);
    setStartsOn("");
    setEndsOn("");
    setMessage(null);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const rule = PAPERS[adding!];
    void send("/api/admin/signed-papers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      kind: adding, party: form.get("party"), startsOn, endsOn: rule.ends ? endsOn : null,
      providerUserId: forProvider ? owner.providerUserId : null,
      communityId: forProvider ? (rule.forCommunity ? form.get("communityId") : null) : owner.communityId,
    }) });
  }

  return (
    <SectionCard title="Signed papers" subtitle={forProvider
      ? "Residents see this provider only after its agreement, its promise to the HOA and its workers’ compensation are recorded."
      : "Providers can be presented to residents only while this agreement is running."}>
      <ul className="divide-y divide-[var(--line)] text-sm">
        {kinds.map((kind) => {
          const rule = PAPERS[kind], mine = papers.filter((paper) => paper.kind === kind);
          return (
            <li key={kind} className="space-y-2 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{rule.title}</h3>
                  <p className="text-[var(--muted)]">{rule.help}</p>
                </div>
                {adding === kind ? null : <button type="button" className={`${button} border border-[var(--line)] text-[var(--teal-800)]`} onClick={() => open(kind)}>Record{" "}<span className="sr-only">{rule.title}</span></button>}
              </div>
              {mine.length === 0 ? <p>Not recorded yet.</p> : (
                <ul className="space-y-1">{mine.map((paper) => (
                  <li key={paper.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className={paper.current ? "" : "text-red-700"}>
                      {paper.community && forProvider ? `${paper.community}: ` : ""}{paper.party}, {paper.endsOn ? `${paperDate(paper.startsOn)} to ${paperDate(paper.endsOn)}` : `signed ${paperDate(paper.startsOn)}`}{paper.current ? "" : " (ended)"}
                      <span className="block text-xs text-[var(--muted)]">Recorded by {paper.recordedByName}</span>
                    </span>
                    {removing === paper.id ? (
                      <span className="flex gap-2">
                        <button type="button" disabled={busy} className={`${button} bg-red-700 text-white`} onClick={() => void send(`/api/admin/signed-papers/${encodeURIComponent(paper.id)}`, { method: "DELETE" })}>Yes, remove it</button>
                        <button type="button" disabled={busy} className={`${button} border border-[var(--line)]`} onClick={() => setRemoving(null)}>Keep it</button>
                      </span>
                    ) : <button type="button" className={`${button} underline`} onClick={() => setRemoving(paper.id)}>Remove{" "}<span className="sr-only">{rule.title}, {paper.party}</span></button>}
                  </li>
                ))}</ul>
              )}
              {adding === kind ? (
                <form className="grid gap-3 rounded-xl border border-[var(--line)] p-3 sm:grid-cols-2" onSubmit={save}>
                  {forProvider && rule.forCommunity ? (
                    <label className="text-xs font-semibold">HOA<select name="communityId" required defaultValue="" className={input}><option value="" disabled>Choose an HOA</option>{owner.communities.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
                  ) : null}
                  <label className="text-xs font-semibold">{rule.party}<input name="party" required maxLength={200} className={input} /></label>
                  <label className="text-xs font-semibold">{rule.starts}<input type="date" required className={input} value={startsOn} onChange={(event) => { setStartsOn(event.target.value); if (kind === "hoa_agreement" && event.target.value) setEndsOn(lastDayOfTerm(event.target.value)); }} /></label>
                  {rule.ends ? <label className="text-xs font-semibold">{rule.ends}<input type="date" required min={startsOn || undefined} className={input} value={endsOn} onChange={(event) => setEndsOn(event.target.value)} />{kind === "hoa_agreement" ? <span className="mt-1 block font-normal text-[var(--muted)]">Filled in as day 90. Change it for an extension.</span> : null}</label> : null}
                  <div className="flex gap-2 sm:col-span-2">
                    <button type="submit" disabled={busy} className={`${button} bg-[var(--teal-800)] text-white`}>{busy ? "Saving…" : "Save"}</button>
                    <button type="button" disabled={busy} className={`${button} border border-[var(--line)]`} onClick={() => setAdding(null)}>Cancel</button>
                  </div>
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>
      {message ? <p role="alert" className="mt-2 text-sm text-red-700">{message}</p> : null}
    </SectionCard>
  );
}
