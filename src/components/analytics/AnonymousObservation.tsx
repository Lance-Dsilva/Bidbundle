"use client";
import { useUser } from "@clerk/nextjs";
import { useEffect } from "react";
type Context =
  | { kind: "request"; communityToken: string; requestToken: string }
  | { kind: "invitation"; invitationId: string };
/** No local queue or cookie before consent. Only the currently visible page is observed. */
export function AnonymousObservation({ context }: { context: Context }) {
  const { isLoaded, isSignedIn } = useUser();
  const serialized = JSON.stringify(context);
  useEffect(() => {
    if (!isLoaded || isSignedIn) return;
    let stopped = false,
      inFlight = false,
      sent = false;
    const observe = async () => {
      if (stopped || sent || inFlight || document.visibilityState !== "visible")
        return;
      inFlight = true;
      try {
        const response = await fetch("/api/analytics/anonymous", {
          cache: "no-store",
        });
        const state = response.ok ? await response.json() : null;
        if (
          !stopped &&
          document.visibilityState === "visible" &&
          state?.allowed === true
        ) {
          const observed = await fetch("/api/analytics/anonymous", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "observe",
              context: JSON.parse(serialized),
            }),
          });
          if (observed.ok) sent = true;
        }
      } catch {
        /* Optional analytics never blocks the page. */
      } finally {
        inFlight = false;
      }
    };
    const granted = () => {
      sent = false;
      void observe();
    };
    void observe();
    document.addEventListener("visibilitychange", observe);
    window.addEventListener("bundleen-analytics-consent", granted);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", observe);
      window.removeEventListener("bundleen-analytics-consent", granted);
    };
  }, [isLoaded, isSignedIn, serialized]);
  return null;
}
