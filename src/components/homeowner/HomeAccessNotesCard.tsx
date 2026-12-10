"use client";

import { useEffect, useState, type FormEvent } from "react";

import { apiFetch, ApiError } from "@/lib/api";

type AccessNotesView = { home: { label: string; accessNotes: string | null } | null; available: boolean };

/** The resident's gate code and pet notes for their own home (#142). */
export function HomeAccessNotesCard() {
  const [view, setView] = useState<AccessNotesView | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<AccessNotesView>("/homeowner/access-notes")
      .then((loaded) => {
        if (!active) return;
        setView(loaded);
        setNotes(loaded.home?.accessNotes ?? "");
      })
      .catch(() => { if (active) setMessage({ tone: "error", text: "We could not load your access notes." }); });
    return () => { active = false; };
  }, []);

  if (!view?.home) return message ? <p role="alert" style={{ fontSize: 12, color: "var(--danger-600)" }}>{message.text}</p> : null;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch("/homeowner/access-notes", { method: "PUT", body: JSON.stringify({ accessNotes: notes }) });
      setMessage({ tone: "ok", text: notes.trim() ? "Access notes saved." : "Access notes removed." });
    } catch (caught) {
      setMessage({ tone: "error", text: caught instanceof ApiError ? caught.message : "We could not save your access notes." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={save}
      style={{ background: "var(--bg-card)", border: "1px solid var(--border-warm)", borderRadius: 18, padding: "20px 22px" }}
    >
      <label htmlFor="home-access-notes" style={{ display: "block", fontWeight: 600, fontSize: 13, color: "var(--ink-900)" }}>
        Home access notes
      </label>
      <p style={{ fontSize: 11, color: "var(--ink-500)", margin: "4px 0 10px" }}>
        Gate code, pets, where to park at {view.home.label}. Only the provider doing an active service at your home sees these. Your HOA does not.
      </p>
      <textarea
        id="home-access-notes"
        maxLength={500}
        rows={3}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        disabled={!view.available || busy}
        style={{ width: "100%", borderRadius: 12, border: "1px solid var(--border-warm)", padding: "8px 12px", fontSize: 14, background: "var(--bg-card)", color: "var(--ink-900)" }}
      />
      {!view.available ? (
        <p style={{ fontSize: 11, color: "var(--ink-500)", marginTop: 6 }}>Access notes are not available right now.</p>
      ) : null}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
        <button
          type="submit"
          disabled={!view.available || busy}
          style={{ height: 34, padding: "0 14px", borderRadius: 999, border: 0, fontSize: 13, fontWeight: 600, background: "var(--terracotta-600)", color: "white", cursor: "pointer" }}
        >
          {busy ? "Saving…" : "Save notes"}
        </button>
        {message ? (
          <span role={message.tone === "error" ? "alert" : "status"} style={{ fontSize: 12, color: message.tone === "error" ? "var(--danger-600)" : "var(--ink-700)" }}>
            {message.text}
          </span>
        ) : null}
      </div>
    </form>
  );
}
