"use client";

import { useSyncExternalStore } from "react";

const noChanges = () => () => {};

/**
 * A date in the reader's own time zone. The server cannot know that zone, so the
 * first render uses UTC on both sides and the reader's zone follows, which keeps
 * the server's HTML and the browser's first render identical.
 */
export function LocalDate({ iso }: { iso: string }) {
  const inBrowser = useSyncExternalStore(noChanges, () => true, () => false);
  const date = new Date(iso);
  return <time dateTime={iso}>{inBrowser ? date.toLocaleDateString() : date.toLocaleDateString("en-US", { timeZone: "UTC" })}</time>;
}
