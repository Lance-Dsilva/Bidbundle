"use client";

import { useState } from "react";

/** Copies one part of the announcement kit exactly as shown. */
export function CopyTextButton({ text, label }: Readonly<{ text: string; label: string }>) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }
  return (
    <span className="inline-flex items-center gap-2 print:hidden">
      <button type="button" className="bb-btn bb-btn-secondary" onClick={copy}>{label}</button>
      <span role="status" className="text-sm text-[#0f8f83]">
        {state === "copied" ? "Copied" : state === "failed" ? "Copy failed. Select the text and copy it instead." : ""}
      </span>
    </span>
  );
}

export function PrintFlyerButton() {
  return (
    <button type="button" className="bb-btn bb-btn-primary print:hidden" onClick={() => window.print()}>
      Print flyer
    </button>
  );
}
