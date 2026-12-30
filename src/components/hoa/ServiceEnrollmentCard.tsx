"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EnrollmentBilling, type EnrollmentBillingClientView } from "@/components/hoa/EnrollmentBilling";
import { ResidentTerms } from "@/components/hoa/ResidentTerms";
import { InviteNeighbors } from "@/components/sharing/InviteNeighbors";
import { PRICE_UNIT_LABELS, PRICE_UNIT_SHORT_LABELS } from "@/lib/service-templates/display";
import { MIN_GROUP_HOMES } from "@/lib/service-templates/schema";
import type { AnswerPrice, ResidentQuote, TierQuote } from "@/lib/service-templates/resident-quote";

/** Mirrors ServiceEnrollmentView from the server module (dates arrive as strings). */
export type ServiceEnrollmentClientView = {
  seller: { name: string; license: string };
  termsVersion: string;
  requestId: string;
  questions: Array<{ key: string; label: string; kind: "home_detail" | "service_detail"; answers: Array<{ key: string; label: string }> }>;
  homesJoined: number;
  countsSavedCards?: boolean;
  joined: boolean;
  joinedByYou: boolean;
  joinedAt: string | null;
  answers: Record<string, string> | null;
  quote: ResidentQuote;
  quotedAnswers: Record<string, string>;
  tiers: TierQuote[];
  savedHomeDetails: Record<string, string>;
  answerPrices: Record<string, Record<string, AnswerPrice>>;
  baseAnswers: Record<string, string>;
  billing?: EnrollmentBillingClientView | null;
};

/**
 * "+ $25.00 per month" over the question's first choice, or, for a frequency, the
 * monthly estimate. The estimate is a whole price, so it is shown only once every
 * question is answered and priced (`complete`); the differences are shown earlier.
 */
function answerPriceLabel(price: AnswerPrice | undefined, unit: string, complete: boolean): string | null {
  if (!price) return null;
  if (price.monthlyEstimateCents !== undefined) return complete ? `about ${money(price.monthlyEstimateCents)} a month` : null;
  return price.addsCents > 0 ? `+ ${money(price.addsCents)} ${unit}` : null;
}

const smallButton = "min-h-11 rounded-xl border px-4 text-xs font-semibold disabled:opacity-60";

function money(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

function sameAnswers(view: ServiceEnrollmentClientView, a: Record<string, string>, b: Record<string, string>) {
  return view.questions.every((question) => a[question.key] !== undefined && a[question.key] === b[question.key]);
}

async function call(path: string, method: "GET" | "POST" | "DELETE", body?: unknown): Promise<ServiceEnrollmentClientView> {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const result = (await response.json().catch(() => null)) as { enrollment?: ServiceEnrollmentClientView; error?: string } | null;
  if (!response.ok || !result?.enrollment) {
    throw Object.assign(new Error(result?.error ?? "Something went wrong. Please try again."), { status: response.status });
  }
  return result.enrollment;
}

/**
 * A resident answers the service's questions once, sees the all-in price for the
 * group size they would join, and joins or leaves. Nothing is charged here.
 */
export function ServiceEnrollmentCard({ requestId }: { requestId: string }) {
  const path = `/api/hoa/requests/${encodeURIComponent(requestId)}/service-enrollment`;
  const [view, setView] = useState<ServiceEnrollmentClientView | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmPause, setConfirmPause] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const quoteSeq = useRef(0);

  const load = useCallback(async () => {
    try {
      const next = await call(path, "GET");
      setView(next);
      // Start from the home's saved details (#118); service details are asked each time.
      setAnswers(next.answers ?? { ...next.savedHomeDetails });
      setError(null);
    } catch (caught) {
      setError((caught as Error).message);
    }
  }, [path]);

  useEffect(() => { void load(); }, [load]);

  const answered = view ? view.questions.every((question) => answers[question.key]) : false;
  // Show a price only for the answers on screen, never a stale one.
  const priced = view !== null && answered && sameAnswers(view, answers, view.quotedAnswers);
  // The per-answer amounts were priced for every answer on screen (others at their base).
  const onScreen = view !== null && view.questions.every((question) => answers[question.key] === undefined || answers[question.key] === view.quotedAnswers[question.key]);

  async function quote(next: Record<string, string>) {
    const seq = ++quoteSeq.current;
    try {
      const quoted = await call(path, "POST", { action: "quote", answers: next });
      if (seq === quoteSeq.current) {
        setView(quoted);
        // Someone in the home joined meanwhile: show the home's own answers.
        if (quoted.joined) setAnswers(quoted.answers ?? {});
        setError(null);
      }
    } catch (caught) {
      if (seq === quoteSeq.current) setError((caught as Error).message);
    }
  }

  function choose(questionKey: string, answerKey: string) {
    if (!view || view.joined) return;
    const next = { ...answers, [questionKey]: answerKey };
    setAnswers(next);
    setNotice(null);
    // A half-answered form is priced with the base answer for the rest, so the
    // amount next to each choice is always for the answers on screen.
    void quote(view.questions.every((question) => next[question.key]) ? next : { ...view.baseAnswers, ...next });
  }

  async function act(run: () => Promise<ServiceEnrollmentClientView>, done: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const next = await run();
      setView(next);
      setAnswers(next.answers ?? answers);
      setNotice(done);
    } catch (caught) {
      setError((caught as Error).message);
      // A 409 means the price or the group moved: show the current price.
      if ((caught as { status?: number }).status === 409 && answered) await quote(answers);
    } finally {
      setBusy(false);
      setConfirmLeave(false);
      setConfirmPause(false);
    }
  }

  /** After leaving, price the answers the resident still sees, not the cheapest ones. */
  async function leave() {
    const left = await call(path, "DELETE");
    const kept = left.answers ?? answers;
    if (!left.questions.every((question) => kept[question.key])) return left;
    return call(path, "POST", { action: "quote", answers: kept }).catch(() => {
      setError("You left this service, but your price could not be refreshed.");
      return left;
    });
  }

  if (!view) {
    return error
      ? <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>
      : <p role="status" className="mt-3 text-xs text-[var(--muted)]">Loading your price…</p>;
  }

  const { quote: current } = view;
  const unit = PRICE_UNIT_LABELS[current.priceUnit];
  // The next group size that costs less. Providers may price two sizes the same.
  const cheaper = view.tiers.find((tier) => tier.minHomes > current.homeCount && tier.totalCents < current.totalCents);

  return (
    <section aria-label="Join this service" className="mt-3 rounded-lg border p-3" style={{ borderColor: "var(--line)" }}>
      <p className="text-xs text-[var(--ink-900)]"><span className="font-semibold">Sold by {view.seller.name}</span>, {view.seller.license}. Bundleen runs the sign-up and charges your card for them.</p>
      <p className="mt-1 text-xs text-[var(--muted)]">
        {view.homesJoined === 1 ? "1 home has" : `${view.homesJoined} homes have`} joined so far.
      </p>

      {onScreen && Object.values(view.answerPrices).some((byAnswer) => Object.values(byAnswer).some((price) => price.addsCents > 0)) ? (
        <p className="mt-1 text-xs text-[var(--muted)]">Amounts are what each choice adds over the first choice, all-in.</p>
      ) : null}
      {view.questions.map((question) => {
        const savedNote = !view.joined && question.kind === "home_detail" && answers[question.key] !== undefined && answers[question.key] === view.savedHomeDetails[question.key];
        const noteId = `${requestId}-${question.key}-saved`;
        return (
        <fieldset key={question.key} className="mt-3" disabled={view.joined || busy} aria-describedby={savedNote ? noteId : undefined}>
          <legend className="text-xs font-semibold text-[var(--ink-900)]">{question.label}</legend>
          <div className="mt-1 flex flex-wrap gap-3">
            {question.answers.map((answer) => (
              <label key={answer.key} className="flex min-h-11 items-center gap-2 text-xs">
                <input
                  type="radio"
                  name={`${requestId}-${question.key}`}
                  value={answer.key}
                  checked={answers[question.key] === answer.key}
                  onChange={() => choose(question.key, answer.key)}
                />
                {answer.label}
                {(() => {
                  // Only when the figures were priced for the answers on screen, never stale ones.
                  const label = onScreen ? answerPriceLabel(view.answerPrices[question.key]?.[answer.key], PRICE_UNIT_SHORT_LABELS[view.quote.priceUnit], priced) : null;
                  return label ? <>{" "}<span className="text-[var(--muted)]">{label}</span></> : null;
                })()}
              </label>
            ))}
          </div>
          {savedNote ? <p id={noteId} className="text-xs text-[var(--muted)]">Saved for your home.</p> : null}
        </fieldset>
        );
      })}

      <div className="mt-3" aria-live="polite">
        {priced ? (
          <>
            <p className="text-sm font-bold text-[var(--ink-900)]">
              {money(current.totalCents)} <span className="text-xs font-normal text-[var(--muted)]">{unit}, all-in</span>
            </p>
            <ul role="list" aria-label="Price breakdown" className="mt-1 space-y-0.5 text-xs text-[var(--muted)]">
              {current.lines.map((line) => (
                <li key={`${line.kind}-${line.label}`} className="flex justify-between gap-3">
                  <span>{line.label}</span>
                  <span>{line.kind === "tier" ? "" : "+ "}{money(line.cents)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Price for a group of {current.homeCount} {current.homeCount === 1 ? "home" : "homes"} ({current.tierLabel}). No other fees.{view.countsSavedCards ? " Only homes with a saved card count toward the price." : ""}
            </p>
            {current.monthlyEstimateCents !== null && current.visitsPerYear !== null ? (
              <p className="text-xs font-semibold text-[var(--ink-900)]">
                About {money(current.monthlyEstimateCents)} a month ({current.visitsPerYear} visits a year). You pay only for visits done.
              </p>
            ) : null}
            {current.homeCount < MIN_GROUP_HOMES ? (
              <p className="text-xs text-[var(--muted)]">Smaller groups pay the {current.tierLabel} price too, so you don’t have to wait for more homes.</p>
            ) : null}
            <p className="mt-2 text-xs font-semibold text-[var(--ink-900)]">Your price at each group size</p>
            <ol role="list" aria-label="Your price at each group size" className="text-xs text-[var(--muted)]">
              {view.tiers.map((tier) => (
                <li key={tier.tierKey} aria-current={tier.tierKey === current.tierKey ? "true" : undefined}
                  className={`flex justify-between gap-3 ${tier.tierKey === current.tierKey ? "font-semibold text-[var(--ink-900)]" : ""}`}>
                  <span>{tier.tierLabel}{tier.tierKey === current.tierKey ? " (now)" : ""}</span>
                  <span>{money(tier.totalCents)}</span>
                </li>
              ))}
            </ol>
            {cheaper ? (
              <p className="mt-1 text-xs font-semibold text-[var(--teal-800)]">
                {cheaper.minHomes - current.homeCount} more {cheaper.minHomes - current.homeCount === 1 ? "home" : "homes"} would bring your price down to {money(cheaper.totalCents)}.
              </p>
            ) : null}
            <p className="text-xs text-[var(--muted)]">Your price drops when enough homes join. We tell you at least 7 days before the month it starts. It does not go up if homes leave.</p>
          </>
        ) : answered ? (
          <p className="text-xs text-[var(--muted)]">{error ? "Price unavailable." : "Updating your price…"}</p>
        ) : (
          <p className="text-xs text-[var(--muted)]">Answer the questions to see your price.</p>
        )}
      </div>

      <p className="mt-2 text-xs font-semibold text-[var(--teal-800)]">Nothing is charged now. You can leave any time.</p>
      {view.billing ? <EnrollmentBilling path={path} unit={PRICE_UNIT_SHORT_LABELS[current.priceUnit]} billing={view.billing} seller={view.seller.name} onSaved={load} /> : null}
      {!view.joined && view.questions.some((question) => question.kind === "home_detail") ? (
        <p className="text-xs text-[var(--muted)]">Home details you join with are saved for your home, so other services can use them.</p>
      ) : null}

      {!view.joined ? (
        <div className="mt-3 text-xs text-[var(--ink-900)]">
          <label className="flex gap-3">
            <input type="checkbox" className="h-5 w-5 shrink-0" checked={accepted} disabled={busy} onChange={(event) => setAccepted(event.target.checked)} />
            <span>I accept the service contract with {view.seller.name} and Bundleen’s platform terms. I own this home, or I have the owner’s permission where it is needed.</span>
          </label>
          <details className="mt-2">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold text-[var(--teal-800)]">Read the contract and terms</summary>
            <div className="max-h-96 overflow-y-auto rounded-lg border p-3 leading-5" style={{ borderColor: "var(--line)" }} tabIndex={0} role="region" aria-label="Contract and terms">
              <ResidentTerms seller={`${view.seller.name}, ${view.seller.license}`} />
            </div>
          </details>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {view.joined && !view.joinedByYou ? (
          <p className="text-xs text-[var(--muted)]">Another resident of your home joined. Only they can leave this service.</p>
        ) : view.joined ? (
          confirmLeave ? (
            <>
              {view.billing?.state === "active" ? <p className="w-full text-xs text-[var(--ink-900)]">Visits from today on are cancelled, unless one has already started. You pay only for completed visits.</p> : null}
              <button type="button" className="min-h-11 rounded-xl bg-red-700 px-4 text-xs font-semibold text-white disabled:opacity-60" disabled={busy}
                onClick={() => void act(leave, "You left this service.")}>Yes, leave</button>
              <button type="button" className="min-h-11 rounded-xl border px-4 text-xs font-semibold" style={{ borderColor: "var(--line)" }} disabled={busy}
                onClick={() => setConfirmLeave(false)}>Stay in</button>
            </>
          ) : confirmPause ? (
            <>
              <p className="w-full text-xs text-[var(--ink-900)]">Visits stop until you resume, and you pay for none of them. A visit today or tomorrow still happens. While paused, your home does not count toward the group price.</p>
              <button type="button" className={smallButton} style={{ borderColor: "var(--line)" }} disabled={busy}
                onClick={() => void act(() => call(path, "POST", { action: "pause" }), "Your service is paused.")}>Yes, pause</button>
              <button type="button" className={smallButton} style={{ borderColor: "var(--line)" }} disabled={busy}
                onClick={() => setConfirmPause(false)}>Keep visits</button>
            </>
          ) : (
            <>
              {view.billing?.paused ? (
                <button type="button" className="min-h-11 rounded-xl bg-[var(--teal-800)] px-4 text-xs font-semibold text-white disabled:opacity-60" disabled={busy}
                  onClick={() => void act(() => call(path, "POST", { action: "resume" }), "Your service is on again. Visits start on a route day at least 2 days away.")}>Resume service</button>
              ) : view.billing?.paused === false ? (
                <button type="button" className={smallButton} style={{ borderColor: "var(--line)" }} disabled={busy}
                  onClick={() => setConfirmPause(true)}>Pause while away</button>
              ) : null}
              <button type="button" className="min-h-11 rounded-xl border px-4 text-xs font-semibold text-[var(--muted)]" style={{ borderColor: "var(--line)" }} disabled={busy}
                onClick={() => setConfirmLeave(true)}>Leave this service</button>
            </>
          )
        ) : (
          <button type="button" className="min-h-11 rounded-xl bg-[var(--teal-800)] px-4 text-xs font-semibold text-white disabled:opacity-60" disabled={busy || !priced || !accepted}
            onClick={() => void act(() => call(path, "POST", { action: "join", answers, expectedTotalCents: current.totalCents, acceptedTermsVersion: view.termsVersion, acceptedSeller: view.seller.name }), "You joined. Nothing is charged now.")}>
            {priced ? `Join at ${money(current.totalCents)}` : "Join"}
          </button>
        )}
      </div>

      {view.joinedByYou ? <InviteNeighbors requestId={requestId} /> : null}
      {notice ? <p role="status" className="mt-2 text-xs text-[var(--teal-800)]">{notice}</p> : null}
      {error ? <p role="alert" className="mt-2 text-xs text-red-700">{error}</p> : null}
    </section>
  );
}
