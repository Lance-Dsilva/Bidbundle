"use client";

import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import type { ServiceInterestSummaryRow } from "@/lib/service-interest";

/**
 * Interest in coming-soon services per community, newest first (#127). Once a
 * service is live in the catalog, an admin chooses an eligible request for one
 * community and sends its launch notice.
 */
export function ServiceInterestTable() {
  const [rows, setRows] = useState<ServiceInterestSummaryRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [requestIds, setRequestIds] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const result = await apiFetch<{ rows: ServiceInterestSummaryRow[] }>("/admin/service-interest", { cache: "no-store" });
      setRows(result.rows);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not load service interest.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const notify = async (serviceKey: string, serviceName: string, communityId: string) => {
    setBusyKey(serviceKey);
    setError(null);
    setSuccess(null);
    try {
      const result = await apiFetch<{ notified: number; remaining: number }>("/admin/service-interest/notify", {
        method: "POST",
        body: JSON.stringify({ serviceKey, communityId, requestId: requestIds[`${serviceKey}|${communityId}`]?.trim() }),
        cache: "no-store",
      });
      setSuccess(`${serviceName}: launch notice sent to ${result.notified}${result.remaining ? `, ${result.remaining} still to send — click again` : ""}.`);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not send launch notices.");
    } finally {
      setBusyKey(null);
    }
  };


  return (
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900">Service interest</h1>
        <p className="mt-1 text-sm text-slate-500">People who asked for a coming-soon service, by community. Most recent interest first.</p>
      </header>
      {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p> : null}
      {success ? <p role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700">{success}</p> : null}
      {rows === null && !error ? <p className="text-sm text-slate-500">Loading…</p> : null}
      {rows && rows.length === 0 ? <p className="text-sm text-slate-500">No one has asked for a coming-soon service yet.</p> : null}
      {rows && rows.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Service</th>
                <th className="px-4 py-2">Community</th>
                <th className="px-4 py-2 text-right">Interested</th>
                <th className="px-4 py-2">Latest</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.serviceKey}|${row.communityId ?? "none"}`} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-medium text-slate-900">{row.serviceName}</td>
                  <td className="px-4 py-2 text-slate-700">{row.communityName ?? "No matching community"}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{row.count}</td>
                  <td className="px-4 py-2 text-slate-500">{new Date(row.latestAt).toLocaleDateString()}</td>
                  <td className="px-4 py-2 text-slate-500">
                    {row.comingSoon ? "Coming soon" : row.waitingCount > 0 ? `Launched · ${row.waitingCount} not yet notified` : "Launched · notified"}
                    {!row.comingSoon && row.waitingCount > 0 && row.communityId && (row.launchRequests?.length ?? 0) > 0 ? <><select className="mt-2 block rounded border px-2 py-1" aria-label={`Open request for ${row.serviceName} in ${row.communityName}`} value={requestIds[`${row.serviceKey}|${row.communityId}`] ?? ""} onChange={(event) => setRequestIds(current => ({ ...current, [`${row.serviceKey}|${row.communityId}`]: event.target.value }))}><option value="">Choose an open request</option>{(row.launchRequests ?? []).map(request => <option key={request.id} value={request.id}>{request.title}</option>)}</select><button className="ml-2 underline disabled:opacity-60" disabled={busyKey !== null || !requestIds[`${row.serviceKey}|${row.communityId}`]?.trim()} onClick={() => void notify(row.serviceKey, row.serviceName, row.communityId!)}>Send launch notice to {row.communityName}</button></> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
