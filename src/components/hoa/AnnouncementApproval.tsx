"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { AnnouncementReview } from "@/lib/announcement-kit";

const day = (iso: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Los_Angeles" }).format(new Date(iso));

/** Shows who approved this exact text and when, or lets the HOA manager approve it (#124). */
export function AnnouncementApproval({ communityId, serviceKey, review }: Readonly<{ communityId: string; serviceKey: string; review: AnnouncementReview }>) {
  const router = useRouter();
  const [approval, setApproval] = useState(review.approval);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function approve() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/hoa/announcement-kit/approve", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ communityId, serviceKey, textHash: review.textHash }),
      });
      const result = (await response.json().catch(() => null)) as { approval?: AnnouncementReview["approval"]; error?: string } | null;
      if (!response.ok || !result?.approval) {
        if (response.status === 409) router.refresh();
        throw new Error(result?.error ?? "The approval could not be saved. Please try again.");
      }
      setApproval(result.approval);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Approval" className="rounded-2xl border border-[#dce7e4] bg-white p-5 print:hidden sm:p-6">
      <h2 className="text-xl font-semibold text-[#102a43]">Approval</h2>
      {approval ? (
        <p role="status" className="mt-2 text-sm text-[#334e68]">Approved by {approval.approvedByName} on {day(approval.approvedAt)}.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-[#334e68]">
            {review.earlierApproval
              ? `The text changed since ${review.earlierApproval.approvedByName} approved it on ${day(review.earlierApproval.approvedAt)}. Please review it again.`
              : "No one has approved this text yet."}
          </p>
          {review.canApprove ? (
            <>
              <p className="mt-2 text-sm text-[#334e68]">Read all three parts below first. Approving saves your name, the date and this exact text. Nothing is sent.</p>
              <button type="button" className="bb-btn bb-btn-primary mt-3 min-h-11" disabled={busy} onClick={() => void approve()}>{busy ? "Saving…" : "Approve this announcement"}</button>
            </>
          ) : (
            <p className="mt-2 text-sm text-[#64748b]">Only a manager of this HOA can approve it.</p>
          )}
        </>
      )}
      {error ? <p role="alert" className="mt-2 text-sm text-red-700">{error}</p> : null}
    </section>
  );
}
