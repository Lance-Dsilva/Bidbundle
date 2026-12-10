"use client";

import { useState } from "react";

/** Copies this community page's link with a ready-made message (#129). */
export function ShareCommunityPage({ communityName, message }: { communityName: string; message: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const share = async () => {
    const text = `${message} ${window.location.href}`;
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={share} className="rounded-full border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-700">
        Share {communityName}&rsquo;s page
      </button>
      <span role="status" className="text-sm text-slate-600">
        {state === "copied" ? "Link and message copied." : state === "failed" ? "Copy failed. Copy the address bar link instead." : ""}
      </span>
    </div>
  );
}
