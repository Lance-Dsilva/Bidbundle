"use client";
import { useEffect, useState } from "react";
export function AnonymousConsent() {
  const [state, setState] = useState<{
    enabled: boolean;
    allowed: boolean;
  } | null>(null);
  const [decided, setDecided] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/analytics/anonymous", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!controller.signal.aborted && s) {
          setState(s);
          setDecided(s.allowed === true);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  if (!state || (!state.enabled && !state.allowed)) return null;
  async function save(allowed: boolean) {
    setPending(true);
    setError("");
    try {
      const r = await fetch("/api/analytics/anonymous", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: allowed ? "allow" : "withdraw" }),
      });
      if (!r.ok) throw new Error();
      setState((prior) => ({ enabled: prior?.enabled === true, allowed }));
      setDecided(true);
      setEditing(false);
      window.dispatchEvent(new Event("bundleen-analytics-consent"));
    } catch {
      setError("Your preference could not be saved. Please try again.");
      try {
        const r = await fetch("/api/analytics/anonymous", {
          cache: "no-store",
        });
        if (r.ok) setState(await r.json());
      } catch {
        /* Keep the error visible if status also fails. */
      }
    } finally {
      setPending(false);
    }
  }
  if (decided && !editing)
    return (
      <button
        type="button"
        className="fixed bottom-2 left-2 z-40 rounded-lg border bg-white px-3 py-2 text-xs shadow-sm"
        onClick={() => setEditing(true)}
      >
        Browser analytics preferences
      </button>
    );
  return (
    <section
      aria-label="Optional browser analytics"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-xl rounded-2xl border bg-white p-5 text-slate-900 shadow-xl"
    >
      <h2 className="font-semibold">Optional activity before sign-in</h2>
      <p className="mt-2 text-sm">
        Allow this browser to use invitation and shared-service page views for
        up to 30 days? We create a first-party analytics cookie only if you
        allow. Activity stays on Bundleen’s servers and is not sent to PostHog
        unless you later sign in, allow account analytics and separately choose
        to link it.
      </p>
      <p className="mt-2 text-xs">
        No names, addresses or payment details are collected. Shared-browser
        activity may include another person’s visits. Declining does not affect
        services. You can withdraw here; the original 30-day limit is not
        extended by linking. Expired local records are removed by the next
        successful scheduled cleanup.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          className="min-h-11 rounded-lg border px-4 py-2"
          disabled={pending}
          onClick={() => void save(false)}
        >
          Decline or withdraw
        </button>
        <button
          className="min-h-11 rounded-lg border px-4 py-2"
          disabled={pending || !state.enabled}
          onClick={() => void save(true)}
        >
          Allow browser analytics
        </button>
        {decided && (
          <button disabled={pending} onClick={() => setEditing(false)}>
            Cancel
          </button>
        )}
      </div>
    </section>
  );
}

export function LinkedBrowserConsent({
  accountAllowed,
  canLink,
}: {
  accountAllowed: boolean;
  canLink: boolean;
}) {
  const [linkable, setLinkable] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/analytics/anonymous", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!controller.signal.aborted) setLinkable(s?.linkable === true);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  async function update(
    action: "link-browser-activity" | "withdraw-linked-activity",
  ) {
    setPending(true);
    setMessage("");
    try {
      const r = await fetch("/api/analytics/anonymous/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!r.ok) throw new Error();
      setLinkable(false);
      setMessage(
        action === "link-browser-activity"
          ? "Browser activity linked with your permission."
          : "Linked browser activity withdrawn from future analytics.",
      );
    } catch {
      setMessage(
        "Unable to update browser activity. Check your account analytics choice and try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <section
      aria-label="Link browser activity"
      className="mt-4 border-t pt-3 text-sm"
    >
      {linkable && canLink && (
        <>
          <p>
            Optionally link this browser’s earlier invitation and service views
            to your account. On a shared browser these may include another
            person’s activity. Only continue if you want that activity
            associated with your account. Original visit times are preserved.
          </p>
          <button
            className="mt-2 min-h-11 rounded-lg border px-3 py-2"
            disabled={pending || !accountAllowed}
            onClick={() => void update("link-browser-activity")}
          >
            Link this browser’s earlier activity
          </button>
          {!accountAllowed && (
            <p className="text-xs">
              Allow account analytics first, then reopen preferences to link.
            </p>
          )}
        </>
      )}
      <button
        className="mt-2 min-h-11 rounded-lg border px-3 py-2"
        disabled={pending}
        onClick={() => void update("withdraw-linked-activity")}
      >
        Withdraw previously linked browser activity
      </button>
      <p className="mt-2 text-xs">
        Withdrawal removes local observations and copies from future analytics.
        It cannot unsend events already sent to PostHog. Linking does not extend
        the browser consent’s original 30-day expiry.
      </p>
      {message && (
        <p role="status" className="mt-2">
          {message}
        </p>
      )}
    </section>
  );
}
