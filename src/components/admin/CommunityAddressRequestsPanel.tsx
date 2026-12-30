"use client";

import { useCallback, useEffect, useState } from "react";

import { AdminEmptyState, formatDate } from "@/components/admin/AdminPrimitives";
import { apiFetch } from "@/lib/api";
import { MAX_BOUNDARY_BYTES, parseBoundary, type CommunityAddressOverview } from "@/lib/community-boundary";

/**
 * Boundary import and the "request to be added" queue (#143). Approving a
 * request adds the home to this community's address list and, when an HOA
 * resident left an email, sends their invitation.
 */
export function CommunityAddressRequestsPanel({ communityId }: { communityId: string }) {
  const [overview, setOverview] = useState<CommunityAddressOverview | null>(null);
  const [geojson, setGeojson] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const base = `/admin/communities/${encodeURIComponent(communityId)}`;

  const load = useCallback(async () => {
    try {
      setOverview(await apiFetch<CommunityAddressOverview>(`${base}/address-requests`, { cache: "no-store" }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not load address requests.");
    }
  }, [base]);

  useEffect(() => { void load(); }, [load]);

  const run = async (key: string, action: () => Promise<string>) => {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      setNotice(await action());
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  };

  const saveBoundary = () => run("boundary", async () => {
    if (new Blob([geojson]).size > MAX_BOUNDARY_BYTES) throw new Error("That file is too large. Simplify the boundary first.");
    let value: unknown;
    try { value = JSON.parse(geojson); } catch { throw new Error("That is not valid GeoJSON."); }
    const parsed = parseBoundary(value);
    if (!parsed.ok) throw new Error(parsed.error);
    await apiFetch(`${base}/boundary`, { method: "PUT", body: JSON.stringify(value) });
    setGeojson("");
    return "Boundary saved.";
  });

  const pending = overview?.requests.filter((request) => request.status === "pending") ?? [];
  const decided = overview?.requests.filter((request) => request.status !== "pending") ?? [];

  return (
    <div className="space-y-5">
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-[13px] font-medium text-green-700">{notice}</p> : null}

      <div className="space-y-2">
        <h3 className="text-[13px] font-bold text-slate-900">Boundary</h3>
        <p className="text-[12px] text-slate-500">
          {overview?.boundary
            ? `${overview.boundary.polygonCount} polygon${overview.boundary.polygonCount === 1 ? "" : "s"}, ${overview.boundary.pointCount} points. Homes inside it can ask to be added.`
            : "No boundary yet. Import one to let homes inside it ask to be added."}
        </p>
        <label className="block text-[12px] font-semibold text-slate-700">
          GeoJSON (Polygon, MultiPolygon, Feature or FeatureCollection)
          <input
            type="file"
            accept=".geojson,.json,application/geo+json,application/json"
            className="mt-1 block text-[12px]"
            onChange={async (event) => { const file = event.target.files?.[0]; if (file) setGeojson(await file.text()); }}
          />
        </label>
        <textarea
          aria-label="Boundary GeoJSON"
          value={geojson}
          onChange={(event) => setGeojson(event.target.value)}
          rows={4}
          placeholder='{"type":"Polygon","coordinates":[[[-117.75,33.68],[-117.74,33.68],[-117.74,33.69],[-117.75,33.68]]]}'
          className="w-full rounded-lg border border-slate-300 p-2 font-mono text-[11px]"
        />
        <div className="flex gap-2">
          <button type="button" className="h-8 rounded-lg bg-slate-900 px-3 text-[12px] font-semibold text-white disabled:opacity-50" disabled={!geojson.trim() || busy !== null} onClick={() => void saveBoundary()}>
            Save boundary
          </button>
          {overview?.boundary ? (
            <button type="button" className="h-8 rounded-lg border border-slate-300 px-3 text-[12px] font-semibold disabled:opacity-50" disabled={busy !== null} onClick={() => void run("clear", async () => { await apiFetch(`${base}/boundary`, { method: "DELETE" }); return "Boundary removed."; })}>
              Remove boundary
            </button>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-[13px] font-bold text-slate-900">Requests to be added ({pending.length} waiting)</h3>
        {overview && pending.length === 0 ? <AdminEmptyState title="No requests waiting" body="Residents who ask to join from the community’s sign-up page, and homes missing from the list, appear here." /> : null}
        <ul className="space-y-2">
          {pending.map((request) => (
            <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
              <div className="min-w-0 text-[12px]">
                <p className="font-semibold text-slate-900">{request.formattedAddress}{request.unit ? ` · ${request.unit}` : ""}</p>
                <p className="text-slate-500">Asked {formatDate(request.createdAt)}{request.email ? ` · ${request.email}` : ""}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="h-8 rounded-lg bg-emerald-700 px-3 text-[12px] font-semibold text-white disabled:opacity-50" disabled={busy !== null} onClick={() => void run(request.id, async () => { const { invitedEmail } = await apiFetch<{ invitedEmail: string | null }>(`${base}/address-requests/${request.id}`, { method: "POST", body: JSON.stringify({ decision: "approve" }) }); return invitedEmail ? `Approved. An invitation was emailed to ${invitedEmail}.` : "Added to the address list."; })}>
                  {request.email ? "Approve and invite" : "Approve"}
                </button>
                <button type="button" className="h-8 rounded-lg border border-slate-300 px-3 text-[12px] font-semibold disabled:opacity-50" disabled={busy !== null} onClick={() => void run(request.id, async () => { await apiFetch(`${base}/address-requests/${request.id}`, { method: "POST", body: JSON.stringify({ decision: "decline" }) }); return "Request declined."; })}>
                  Decline
                </button>
              </div>
            </li>
          ))}
        </ul>
        {decided.length > 0 ? (
          <details className="text-[12px] text-slate-600">
            <summary className="cursor-pointer">Recently decided ({decided.length})</summary>
            <ul className="mt-2 space-y-1">
              {decided.map((request) => (
                <li key={request.id}>{request.formattedAddress}{request.unit ? ` · ${request.unit}` : ""} — {request.status} {formatDate(request.reviewedAt)}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </div>
  );
}
