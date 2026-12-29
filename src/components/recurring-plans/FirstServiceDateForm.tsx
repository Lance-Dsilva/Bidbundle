"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export type ServiceToSchedule = { agreementId: string; title: string; communityName: string; homesJoined: number; earliestDate: string };

/** The awarded provider picks the first service date of a standard service (#122). Its weekday becomes the route day. */
export function FirstServiceDateForm({ service }: { service: ServiceToSchedule }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const weekday = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/recurring-plans/first-service-date", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agreementId: service.agreementId, date }),
      });
      const result = (await response.json().catch(() => null)) as { id?: string; error?: string } | null;
      if (!response.ok || !result?.id) throw new Error(result?.error ?? "The date could not be saved. Please try again.");
      router.push(`/app/recurring-plans/${encodeURIComponent(result.id)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Please try again.");
      setBusy(false);
    }
  }

  return (
    <form className="bb-card bb-card-pad space-y-3" onSubmit={(event) => void submit(event)}>
      <h2 className="text-lg font-semibold">Set the first service date: {service.title}</h2>
      <p>{service.communityName} · {service.homesJoined} {service.homesJoined === 1 ? "home" : "homes"} joined</p>
      <label className="block">First service date
        <input type="date" className="block min-h-11 rounded border p-2" min={service.earliestDate} value={date} required disabled={busy} onChange={(event) => setDate(event.target.value)} />
      </label>
      <p>{weekday ? `Your route day will be ${weekday}, every week. ` : "The weekday you pick becomes your weekly route day. "}Residents then save a card. The date cannot be changed after you save it.</p>
      <button type="submit" className="bb-btn bb-btn-primary min-h-11" disabled={busy || !date}>{busy ? "Saving…" : "Save first service date"}</button>
      {error ? <p role="alert">{error}</p> : null}
    </form>
  );
}
