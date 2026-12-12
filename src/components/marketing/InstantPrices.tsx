"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { CommunityInterestForm } from "@/components/marketing/CommunityInterestForm";
import { ServiceInterestButton } from "@/components/marketing/ServiceInterestButton";
import { ApiError, apiFetch } from "@/lib/api";
import { instantPriceLookupSchema, type InstantPriceResult, type PricedService } from "@/lib/instant-prices";

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "usd", maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
const UNIT_SHORT = { per_home_per_month: "/month", per_home_per_visit: "/visit" } as const;
const homes = (count: number) => `${count} ${count === 1 ? "home" : "homes"}`;

function PricedCard({ service }: { service: PricedService }) {
  const unit = UNIT_SHORT[service.priceUnit];
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-900">{service.name}</h3>
        <p className="text-lg font-semibold text-teal-800">from {money(service.fromCents)}{unit}</p>
      </div>
      <p className="mt-1 text-sm text-slate-600">{service.cadenceLabel}</p>
      <p className="mt-3 text-sm text-slate-700" aria-label={`${service.name} price by group size`}>
        {service.tiers.map((tier) => `${tier.label} ${money(tier.totalCents)}`).join(" · ")} {unit.replace("/", "per ")}
      </p>
      <p className="mt-2 text-sm text-slate-700">
        {homes(service.homesJoined)} joined
        {service.homesToNextTier !== null && service.nextTierCents !== null
          ? ` · ${service.homesToNextTier} more ${service.homesToNextTier === 1 ? "home" : "homes"} to lower the price to ${money(service.nextTierCents)}${unit}`
          : ""}
      </p>
      {service.basePriceFor.length ? <p className="mt-2 text-xs text-slate-500">Price for a standard home ({service.basePriceFor.join(", ")}). Includes Bundleen&apos;s fee.</p> : <p className="mt-2 text-xs text-slate-500">Includes Bundleen&apos;s fee.</p>}
    </li>
  );
}

/**
 * Instant prices by address (#117): the visitor's address finds their
 * community; every service shows its price or "Coming soon". No account.
 */
export function InstantPrices() {
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<InstantPriceResult | null>(null);
  // Before hydration a native submit would put the address in the URL and access logs.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const inFlight = useRef(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    setResult(null);
    setError(null);
    const data = new FormData(event.currentTarget);
    const parsed = instantPriceLookupSchema.safeParse({
      addressLine1: String(data.get("addressLine1") ?? ""),
      unit: String(data.get("unit") ?? ""),
      postalCode: String(data.get("postalCode") ?? ""),
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0] ?? "form")] ??= issue.message;
      setFields(next);
      return;
    }
    inFlight.current = true;
    setPending(true);
    setFields({});
    setError(null);
    try {
      setResult(await apiFetch<InstantPriceResult>("/instant-prices", { method: "POST", body: JSON.stringify(parsed.data), cache: "no-store" }));
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields) setFields(caught.fields);
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  const fieldError = (name: string) => fields[name] ? <p id={`prices-${name}-error`} role="alert" className="text-xs text-red-600">{fields[name]}</p> : null;
  const input = "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900";

  return (
    <div>
      <form method="post" onSubmit={(event) => void submit(event)} noValidate aria-label="Find prices for my address" aria-busy={pending} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-[1fr_7rem_8rem_auto] sm:items-end">
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Street address
          <input name="addressLine1" autoComplete="address-line1" className={input} aria-invalid={Boolean(fields.addressLine1)} aria-describedby={fields.addressLine1 ? "prices-addressLine1-error" : undefined} />
          {fieldError("addressLine1")}
        </label>
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          Unit (optional)
          <input name="unit" autoComplete="address-line2" className={input} aria-invalid={Boolean(fields.unit)} aria-describedby={fields.unit ? "prices-unit-error" : undefined} />
          {fieldError("unit")}
        </label>
        <label className="grid gap-1 text-sm font-semibold text-slate-700">
          ZIP code
          <input name="postalCode" autoComplete="postal-code" inputMode="numeric" className={input} aria-invalid={Boolean(fields.postalCode)} aria-describedby={fields.postalCode ? "prices-postalCode-error" : undefined} />
          {fieldError("postalCode")}
        </label>
        <button type="submit" disabled={pending || !hydrated} className="min-h-11 rounded-xl bg-teal-700 px-5 font-semibold text-white disabled:opacity-60">
          {pending ? "Finding prices…" : "See prices"}
        </button>
      </form>
      <p className="mt-2 text-xs text-slate-500">We use your address only to find your community. It is not saved.</p>
      {error ? <p role="alert" className="mt-4 text-sm text-red-700">{error}</p> : null}

      {result?.status === "matched" ? (
        <section className="mt-8" aria-labelledby="prices-community">
          <h2 id="prices-community" className="text-2xl font-semibold text-slate-900">You&apos;re in {result.communityName}</h2>
          <ul className="mt-5 grid gap-4">
            {result.services.map((service) => service.status === "priced"
              ? <PricedCard key={service.serviceKey} service={service} />
              : (
                <li key={service.serviceKey} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-lg font-semibold text-slate-900">{service.name}</h3>
                    <p className="text-sm font-semibold text-slate-600">Coming soon</p>
                  </div>
                  {service.takesInterest
                    ? <div className="mt-3"><ServiceInterestButton serviceKey={service.serviceKey} serviceName={service.name} /></div>
                    : <p className="mt-2 text-sm text-slate-600">No provider in {result.communityName} yet.</p>}
                </li>
              ))}
          </ul>
        </section>
      ) : null}

      {result?.status === "outside" ? (
        <section className="mt-8" aria-labelledby="prices-outside">
          <h2 id="prices-outside" className="text-2xl font-semibold text-slate-900">We&apos;ll let you know when Bundleen reaches you</h2>
          <p className="mt-3 text-slate-600">
            We couldn&apos;t match that address to a Bundleen community. If your community already uses Bundleen,{" "}
            <Link href="/request-address" className="font-semibold text-teal-700">ask to have your home added</Link>. Otherwise, leave your email and tell us about your community.
          </p>
          <div className="mt-5"><CommunityInterestForm /></div>
        </section>
      ) : null}
    </div>
  );
}
