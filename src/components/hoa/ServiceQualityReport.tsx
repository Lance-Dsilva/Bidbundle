"use client";
import { QualityEvidence } from "./QualityEvidence";
import type { VisitProblem } from "@/lib/hoa-types";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { useRef, useState } from "react";

const REASONS = [["incomplete", "Visit was incomplete"], ["not_as_described", "Not as described"], ["damage", "Damage"], ["other", "Other problem"]] as const;

function statusText({ report, notChargedIfUnfixed }: VisitProblem) {
  const by = report!.fixBy ? ` by ${report!.fixBy}` : "";
  const otherwise = notChargedIfUnfixed && report!.fixBy ? " If they do not, you are not charged for this visit." : "";
  switch (report!.state) {
    case "reported": return `We told the provider. They need to fix it${by}.${otherwise}`;
    case "redo_pending": return `The provider is coming back to fix it${report!.fixDay ? ` on ${report!.fixDay}` : by}.${otherwise}`;
    case "refund_pending": return "We are working on your refund.";
    case "redo_complete": return "The provider came back and marked it fixed.";
    case "refund_complete": return "Your refund is complete.";
    case "not_charged": return "It was not fixed, so you are not charged for this visit.";
    default: return "We reviewed your report. This visit is billed as usual.";
  }
}

export function ServiceQualityReport({ visitId, problem }: { visitId: string; problem: VisitProblem }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const { report, complaints, notCounted, notChargedIfUnfixed } = problem;
  if (report) return <div className="mt-3 space-y-2 rounded-lg border border-[var(--line)] p-3 text-sm">
    <p className="font-semibold">Problem reported{report.complaint ? `: ${report.complaint}` : ""}</p>
    <p>{statusText(problem)}</p>
    {report.id && report.open && <><p><a href="/app/support" className="underline">Message Support</a></p><QualityEvidence claimId={report.id} canUpload={report.state === "reported"} /></>}
  </div>;
  if (saved) return <div className="space-y-3"><p role="status" className="mt-3 text-sm">Your report is saved. The provider has 48 hours to fix it.{notChargedIfUnfixed ? " If they do not, you are not charged for this visit." : ""} Follow up in <a href="/app/support" className="underline">Support</a>.</p><QualityEvidence claimId={saved} canUpload /></div>;
  if (!open) return <button type="button" className="bb-btn bb-btn-secondary mt-3 min-h-11" onClick={() => setOpen(true)}>Report a problem</button>;
  return <form className="mt-4 space-y-3" onSubmit={async event => {
    event.preventDefault(); if (lock.current) return;
    const data = new FormData(event.currentTarget);
    lock.current = true; setBusy(true); setError(null);
    try {
      const photo = data.get("file");
      if (photo instanceof File) data.set("file", await shrinkPhoto(photo));
      const response = await fetch(`/api/hoa/visits/${encodeURIComponent(visitId)}/quality`, { method: "POST", credentials: "same-origin", body: data });
      const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "Unable to save your report.");
      setSaved(result.id);
    } catch (error) { setError(error instanceof Error ? error.message : "Unable to save your report."); }
    finally { lock.current = false; setBusy(false); }
  }}>
    <p className="text-sm">You can report a problem until {problem.reportUntil}. The provider then has 48 hours to fix it.{notChargedIfUnfixed ? " If they do not, you are not charged for this visit." : ""}</p>
    <label className="block text-sm">What is the problem?<select name={complaints.length ? "complaint" : "reason"} className="bb-input mt-1 w-full" disabled={busy}>
      {complaints.length ? complaints.map(complaint => <option key={complaint} value={complaint}>{complaint}</option>) : REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {notCounted.length > 0 && <div className="text-xs"><p className="font-semibold">Not covered:</p><ul className="list-disc pl-5">{notCounted.map(item => <li key={item}>{item}</li>)}</ul>
      <p className="mt-1">For damage to your home or anything else, <a href="/app/support" className="underline">contact Support</a>.</p></div>}
    <label className="block text-sm">Photo of the problem<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required disabled={busy} className="mt-1 block max-w-full" /></label>
    <label className="block text-sm">What went wrong?<textarea name="description" required minLength={10} maxLength={4000} rows={4} className="bb-input mt-1 w-full" disabled={busy} /></label>
    <p className="text-xs">The photo and your description are shared with the service provider. Do not include gate codes or payment details.</p>
    <button className="bb-btn bb-btn-primary min-h-11" disabled={busy}>{busy ? "Saving…" : "Submit report"}</button>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </form>;
}
