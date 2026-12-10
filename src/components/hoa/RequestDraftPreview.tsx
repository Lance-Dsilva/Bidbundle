"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { requestDraft, requestDraftEvent, type RequestDraft } from "@/lib/ai-navigation";

export function RequestDraftPreview({ communityId, disabled }: { communityId: string; disabled: boolean }) {
  const target = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<RequestDraft | null>(null);
  useLayoutEffect(() => {
    const element = target.current;
    setDraft(null);
    function receive(event: Event) {
      const parsed = requestDraft.safeParse((event as CustomEvent<unknown>).detail);
      if (parsed.success) setDraft(parsed.data);
    }
    if (!element) return;
    element.addEventListener(requestDraftEvent, receive);
    element.id = `ai-hoa-draft-${communityId}`;
    return () => {
      element.removeAttribute("id");
      element.removeEventListener(requestDraftEvent, receive);
    };
  }, [communityId]);

  function useDraft() {
    const fields = target.current?.closest("form")?.elements;
    const title = fields?.namedItem("title");
    const description = fields?.namedItem("description");
    const publish = fields?.namedItem("publish");
    if (!draft || !(title instanceof HTMLInputElement) || !(description instanceof HTMLTextAreaElement) || !(publish instanceof HTMLInputElement)) return;
    title.value = draft.title;
    description.value = draft.description;
    publish.checked = false;
    setDraft(null);
    title.focus();
  }

  return <div ref={target} aria-live="polite">
    {draft && <section aria-label="Proposed request" className="mb-4 rounded-xl border border-teal-700 p-4">
      <h3 className="font-semibold">Proposed request</h3>
      <p className="mt-2 font-medium">{draft.title}</p>
      <p className="whitespace-pre-wrap">{draft.description}</p>
      <p className="mt-2 text-sm">Use this wording to replace the title and scope. Review the form before saving. Publishing will be turned off.</p>
      <div className="mt-2 flex gap-4">
        <button type="button" className="min-h-11 font-semibold underline" disabled={disabled} onClick={useDraft}>Use in form</button>
        <button type="button" className="min-h-11 underline" onClick={() => setDraft(null)}>Dismiss</button>
      </div>
    </section>}
  </div>;
}
