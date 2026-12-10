"use client";

import { useEffect, useState } from "react";

import type { UnitImportResult, UnitSummary } from "@/lib/hoa-types";

/**
 * A neighborhood's home address list (#143): how many homes are on file, and
 * an idempotent CSV import with a dry run. Neighborhoods have no HOA address
 * to inherit, so each row carries a full address of its own.
 */

async function requestJson<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    ...(body !== undefined
      ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : {}),
  });
  const result = (await response.json().catch(() => null)) as (Record<string, unknown> & { error?: string }) | null;
  if (!response.ok) throw new Error(result?.error ?? "Something went wrong. Please try again.");
  return (result ?? {}) as T;
}

export function NeighborhoodAddressListPanel({ communityId }: { communityId: string }) {
  const [homeCount, setHomeCount] = useState<number | null>(null);
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<UnitImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const unitsPath = `/api/admin/communities/${encodeURIComponent(communityId)}/units`;

  useEffect(() => {
    let active = true;
    requestJson<{ units: UnitSummary[] }>("GET", unitsPath)
      .then((result) => { if (active) setHomeCount(result.units.length); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load homes."); });
    return () => { active = false; };
  }, [unitsPath]);

  const runImport = async (commit: boolean) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const { result } = await requestJson<{ result: UnitImportResult }>("POST", `${unitsPath}/import`, { csv, commit });
      setPreview(result);
      if (result.committed) {
        const refreshed = await requestJson<{ units: UnitSummary[] }>("GET", unitsPath);
        setHomeCount(refreshed.units.length);
        setCsv("");
        setSuccess(`${result.createCount} homes added.`);
      } else {
        setSuccess("Dry run complete — nothing written yet.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {error ? <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</p> : null}
      {success ? <p className="rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700" role="status">{success}</p> : null}
      <p className="text-sm" style={{ color: "var(--ink-900)" }}>
        <span className="font-semibold">{homeCount ?? "—"}</span> homes on file
      </p>
      <div className="rounded-lg p-3" style={{ background: "var(--canvas)" }}>
        <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
          CSV import (address,unit,locality,region,postalCode,lotSize)
        </p>
        <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
          Every row needs a street address, locality, region and postal code. Unit and lot size (square feet) are
          optional. The same home written differently (St/Street, Apt/#) is imported once.
        </p>
        <textarea
          aria-label="Neighborhood address CSV"
          className="mt-2 min-h-24 w-full rounded-lg border p-3 font-mono text-xs outline-none"
          style={{ borderColor: "var(--line)", background: "var(--paper)" }}
          onChange={(event) => { setCsv(event.currentTarget.value); setPreview(null); }}
          placeholder="address,unit,locality,region,postalCode,lotSize"
          value={csv}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            className="h-9 rounded-lg border px-3 text-xs font-semibold disabled:opacity-60"
            style={{ borderColor: "var(--line)", color: "var(--ink-700)" }}
            disabled={busy || !csv.trim()}
            onClick={() => void runImport(false)}
            type="button"
          >
            Dry run
          </button>
          <button
            className="h-9 rounded-lg px-3 text-xs font-semibold text-white disabled:opacity-60"
            style={{ background: "var(--teal-800)" }}
            disabled={busy || !csv.trim() || !preview || preview.committed}
            onClick={() => void runImport(true)}
            type="button"
          >
            Commit import
          </button>
          {preview && !preview.committed ? (
            <span className="self-center text-xs" style={{ color: "var(--muted)" }}>
              Dry run: {preview.createCount} new · {preview.duplicateCount} duplicates · {preview.invalidCount} invalid
              {preview.lotSizeCount ? ` · ${preview.lotSizeCount} with lot size` : ""}
            </span>
          ) : null}
        </div>
        {preview && preview.rows.some((row) => row.status !== "create") ? (
          <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs" style={{ color: "var(--muted)" }}>
            {preview.rows.filter((row) => row.status !== "create").slice(0, 20).map((row) => (
              <li key={`${row.line}-${row.label}`}>
                Line {row.line} ({row.label || "no address"}):{" "}
                {row.status === "already_exists"
                  ? "already on file — skipped"
                  : row.status === "duplicate_in_file"
                    ? "duplicate in file — skipped"
                    : row.problem}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
