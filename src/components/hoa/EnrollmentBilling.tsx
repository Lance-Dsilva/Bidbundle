"use client";
import { useRef, useState, type FormEvent } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { paymentCopy, publicPaymentMode } from "@/lib/payment-mode-copy";
import { stripePublishableKeyForMode } from "@/lib/stripe-publishable-key";

const modeKey = stripePublishableKeyForMode(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
const stripePromise = modeKey ? loadStripe(modeKey) : null;
const copy = paymentCopy(publicPaymentMode());

/** Mirrors EnrollmentBillingView from the server module. */
export type EnrollmentBillingClientView = {
  state: "not_scheduled" | "card_needed" | "active" | "ending";
  firstServiceDate: string | null;
  startDate: string | null;
  endDate: string | null;
  nextVisitDate?: string | null;
  homesReady: number;
  prices: Array<{ month: string; homes: number; totalCents: number; final: boolean }>;
  paymentPlanId?: string | null;
  paused?: boolean | null;
  replacement?: { provider: string; startDate: string } | null;
  offer: { termsToken: string; monthlyMaximumCents: number; feeBps: number; feeMinCents: number } | null;
};
type Setup = { clientSecret: string; subscriptionId: string };

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const day = (key: string) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));
const monthName = (key: string) => new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));
const primary = "min-h-11 rounded-xl bg-[var(--teal-800)] px-4 text-xs font-semibold text-white disabled:opacity-60";

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(path, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !result) throw new Error(result?.error ?? "Something went wrong. Please try again.");
  return result;
}

/** Monthly billing for a home that joined: this month's price, next month's, and saving a card. */
export function EnrollmentBilling({ path, unit, seller, billing, onSaved }: { path: string; unit: string; seller: string; billing: EnrollmentBillingClientView; onSaved: () => Promise<void> }) {
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);

  if (billing.state === "not_scheduled") {
    return <p className="mt-3 text-xs text-[var(--muted)]">Your provider has not set the first service date yet. We will ask for a card after that.</p>;
  }
  const { offer } = billing;

  async function start() {
    if (busy || !offer) return;
    setBusy(true);
    setError(null);
    try {
      setSetup((await post<{ setup: Setup }>(path, { action: "start_billing", termsToken: offer.termsToken, accepted: true })).setup);
    } catch (caught) {
      setError((caught as Error).message);
      await onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Monthly billing" className="mt-3 rounded-lg bg-[var(--canvas)] p-3 text-xs text-[var(--ink-900)]">
      <h5 className="font-semibold">Monthly billing</h5>
      {billing.nextVisitDate ? <p className="mt-1 font-semibold">Next visit: {day(billing.nextVisitDate)}</p> : null}
      {billing.state === "active" && !billing.paused && !billing.nextVisitDate ? <p className="mt-1">Your card is saved.{billing.startDate && billing.startDate > new Date().toISOString().slice(0, 10) ? ` Your visits start ${day(billing.startDate)}.` : ""}</p> : null}
      {billing.paused ? <p role="status" className="mt-1 font-semibold">You paused this service. You get no new visits and pay for none until you resume.</p> : null}
      {billing.paymentPlanId ? (
        <p role="status" className="mt-2 rounded-lg bg-amber-50 p-2 text-amber-900">
          {billing.state === "card_needed" ? "You have an unpaid bill for this service. " : "A bill is unpaid, so your visits are paused. "}<a className="font-semibold underline" href={`/app/recurring-plans/${encodeURIComponent(billing.paymentPlanId)}`}>Pay the bill</a>{billing.state === "card_needed" ? " first, then save a card here." : " and they start again on the next route day at least 2 days away."}
        </p>
      ) : null}
      {billing.state === "ending" && billing.replacement ? <p className="mt-1">Your provider stops this service on {day(billing.replacement.startDate)}, and {billing.replacement.provider} can take over that day. To continue, join {billing.replacement.provider}’s service on this page and accept its contract. If you don’t, your service ends then.</p>
        : billing.state === "ending" ? <p className="mt-1">Your provider is ending this service{billing.endDate ? `. The last day is before ${day(billing.endDate)}` : ""}.</p> : null}
      <ul role="list" aria-label="Price by month" className="mt-1 space-y-0.5">
        {billing.prices.map((price) => (
          <li key={price.month} className="flex justify-between gap-3">
            <span>{monthName(price.month)}{price.final ? "" : " (estimate)"}</span>
            <span>{money(price.totalCents)} {unit}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[var(--muted)]">
        {billing.homesReady} {billing.homesReady === 1 ? "home has" : "homes have"} a card saved. That number, counted 7 days before each month, sets the month’s price. The price can drop when homes join. It does not go up if homes leave.
      </p>
      {offer && !setup ? (
        <>
          <p className="mt-2">{seller} sells this service. Bundleen charges your card for them, so your card statement shows Bundleen. You are charged once a month, after the month ends, for completed visits only. Your visits can start {billing.startDate ? day(billing.startDate) : "soon"}.</p>
          <label className="mt-2 flex gap-3">
            <input type="checkbox" className="h-5 w-5 shrink-0" checked={accepted} disabled={busy} onChange={(event) => setAccepted(event.target.checked)} />
            <span>I authorize Bundleen, as payment agent for {seller}, to save my {copy.card} and charge it once a month for completed visits, up to {money(offer.monthlyMaximumCents)} a month including Bundleen’s fee ({offer.feeBps / 100}%, at least {money(offer.feeMinCents)}). I can cancel any time and then pay only for completed visits.</span>
          </label>
          <button type="button" className={`mt-2 ${primary}`} disabled={!accepted || busy || !stripePromise} onClick={() => void start()}>{busy ? "Preparing…" : "Save a card"}</button>
          {!stripePromise ? <p role="status" className="mt-1">{copy.cardUnavailable}</p> : null}
        </>
      ) : null}
      {setup && stripePromise ? (
        <Elements stripe={stripePromise} options={{ clientSecret: setup.clientSecret }}>
          <CardForm path={path} subscriptionId={setup.subscriptionId} onSaved={async () => { await onSaved(); setSetup(null); }} />
        </Elements>
      ) : null}
      {error ? <p role="alert" className="mt-2 text-red-700">{error}</p> : null}
    </section>
  );
}

function CardForm({ path, subscriptionId, onSaved }: { path: string; subscriptionId: string; onSaved: () => Promise<void> }) {
  const stripe = useStripe();
  const elements = useElements();
  // A verified card is kept if saving it fails, so a retry does not ask for it again.
  const verified = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!stripe || !elements || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (!verified.current) {
        const result = await stripe.confirmSetup({ elements, redirect: "if_required" });
        if (result.error || result.setupIntent?.status !== "succeeded") throw new Error(result.error?.message ?? "Your card could not be verified.");
        verified.current = result.setupIntent.id;
      }
      await post(path, { action: "confirm_billing", subscriptionId, setupIntentId: verified.current });
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="mt-2 space-y-3" onSubmit={(event) => void submit(event)}>
      <PaymentElement />
      <button className={primary} disabled={busy || !stripe || !elements}>{busy ? "Saving…" : "Save card. Nothing is charged now."}</button>
      {error ? <p role="alert" className="text-red-700">{error}</p> : null}
    </form>
  );
}
