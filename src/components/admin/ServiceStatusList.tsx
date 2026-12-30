"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { apiFetch } from "@/lib/api";
import { SERVICE_STATUS_LABELS, SERVICE_STATUSES, type ServiceStatus } from "@/lib/service-interest";

type Row = { key: string; name: string; status: ServiceStatus; canLaunch: boolean };

/** What the public homepage says about each service (#135). */
export function ServiceStatusList({ services }: { services: Row[] }) {
  const router = useRouter();
  const [choices, setChoices] = useState<Record<string, ServiceStatus>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  const save = async (row: Row, status: ServiceStatus) => {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch("/admin/service-statuses", { method: "POST", body: JSON.stringify({ serviceKey: row.key, status }), cache: "no-store" });
      setMessage({ error: false, text: `${row.name} now shows as "${SERVICE_STATUS_LABELS[status]}" on the homepage.` });
      router.refresh();
    } catch (caught) {
      setMessage({ error: true, text: caught instanceof Error ? caught.message : "We could not change the status." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-2xl font-semibold text-slate-900">Homepage status</h2>
        <p className="mt-1 text-sm text-slate-500">What visitors see for each service under "See all services". A change can take a minute to appear. Changing it sends no messages. A service can open once its scope and price questions are set up.</p>
      </header>
      {message ? <p role={message.error ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm font-medium ${message.error ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{message.text}</p> : null}
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {services.map((row) => {
          const choice = choices[row.key] ?? row.status;
          return (
            <li key={row.key} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="min-w-40 flex-1 font-medium text-slate-900">{row.name}</span>
              {row.canLaunch ? <>
                <select aria-label={`Status of ${row.name}`} className="min-h-11 rounded border px-2" disabled={busy} value={choice} onChange={(event) => setChoices((current) => ({ ...current, [row.key]: event.target.value as ServiceStatus }))}>
                  {SERVICE_STATUSES.map((status) => <option key={status} value={status}>{SERVICE_STATUS_LABELS[status]}</option>)}
                </select>
                <button type="button" className="min-h-11 rounded border px-3 font-semibold disabled:opacity-60" disabled={busy || choice === row.status} onClick={() => void save(row, choice)} aria-label={`Save ${row.name}`}>Save</button>
              </> : <span className="text-slate-500">{SERVICE_STATUS_LABELS[row.status]} (not set up yet)</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
