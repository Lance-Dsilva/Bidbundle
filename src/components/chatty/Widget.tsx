import { useState } from "react";
import type { Widget as Data } from "@/lib/chatty";
export function Widget({
  data,
  onSave,
}: {
  data: Data;
  onSave?: (note: string) => Promise<void>;
}) {
  const [text, setText] = useState(data.note),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  async function save() {
    if (!onSave) return;
    setSaving(true);
    setError("");
    try {
      await onSave(text.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }
  const title = {
    compare_bids: "Two provider bids",
    compare_starts: "Proposed starts",
    explain_cost: "Earlier-start premium",
    draft_board_note: "Board note",
  }[data.kind];
  return (
    <article className="ct-widget">
      <small>Sample request · Weekly pool care</small>
      <h2>{title}</h2>
      {(data.kind === "compare_bids" || data.kind === "compare_starts") && (
        <table>
          <thead>
            <tr>
              <th>Provider</th>
              <th>Home / month</th>
              <th>Start</th>
            </tr>
          </thead>
          <tbody>
            {data.offers.map((o) => (
              <tr key={o.provider}>
                <th>{o.provider}</th>
                <td>${o.monthly}</td>
                <td>Jan {o.startDay}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data.kind === "explain_cost" && (
        <>
          <strong className="ct-number">
            ${data.premium}
            <em> / month</em>
          </strong>
          <p>
            {data.homes} homes · ${data.premium * data.months} across{" "}
            {data.months} months
          </p>
        </>
      )}
      {data.kind === "draft_board_note" &&
        (onSave ? (
          <>
            <textarea
              aria-label="Private board note"
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button
              disabled={saving || !text.trim() || text.trim() === data.note}
              onClick={() => void save()}
            >
              {saving ? "Saving…" : "Save draft"}
            </button>
            {error && <p role="alert">{error}</p>}
          </>
        ) : (
          <p>{data.note}</p>
        ))}
    </article>
  );
}
