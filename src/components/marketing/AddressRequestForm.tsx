"use client";

import { useState, type FormEvent } from "react";

import { ApiError, apiFetch } from "@/lib/api";
import { addressRequestSchema, joinRequestSchema, type AddressRequestOutcome } from "@/lib/community-boundary";

const OUTCOME_MESSAGES: Record<AddressRequestOutcome["status"], string> = {
  requested: "Thanks. Your home is inside a Bundleen community, and we've asked our team to add it to the address list.",
  on_file: "Good news: your home is already on your community's address list.",
  outside: "Your address isn't inside a Bundleen community yet.",
};

const JOIN_MESSAGES: Record<AddressRequestOutcome["status"], string> = {
  ...OUTCOME_MESSAGES,
  requested: "Thanks. Bundleen will check your home and email you an invitation. Open it to create your account and join. Nothing is charged.",
  outside: "That address doesn’t look like it’s in this community. Check it and try again, or contact support@bundleen.com.",
};

const FIELDS = [
  { name: "addressLine1", label: "Street address", autoComplete: "address-line1" },
  { name: "unit", label: "Unit (optional)", autoComplete: "address-line2" },
  { name: "locality", label: "City", autoComplete: "address-level2" },
  { name: "region", label: "State", autoComplete: "address-level1" },
  { name: "postalCode", label: "ZIP code", autoComplete: "postal-code" },
  { name: "email", label: "Email (optional, so we can reply)", autoComplete: "email" },
] as const;

/**
 * "Request to be added" for a home missing from its community's list (#143).
 * With a community token it is the way to join without an invitation (#146).
 */
export function AddressRequestForm({ communityToken }: { communityToken?: string }) {
  const joining = communityToken !== undefined;
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<AddressRequestOutcome["status"] | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values = Object.fromEntries(FIELDS.map(({ name }) => [name, String(data.get(name) ?? "")]));
    const parsed = joining ? joinRequestSchema.safeParse({ ...values, communityToken }) : addressRequestSchema.safeParse(values);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0] ?? "form")] ??= issue.message;
      setFields(next);
      return;
    }
    setFields({});
    setError(null);
    setSaving(true);
    try {
      const result = await apiFetch<AddressRequestOutcome>("/community-address-requests", {
        method: "POST",
        body: JSON.stringify(parsed.data),
        cache: "no-store",
      });
      setOutcome(result.status);
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields) setFields(caught.fields);
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (outcome) return <p role="status" className="rounded-xl bg-white p-5 text-base text-slate-800 shadow-sm">{(joining ? JOIN_MESSAGES : OUTCOME_MESSAGES)[outcome]}</p>;

  return (
    <form className="grid gap-4 rounded-xl bg-white p-5 shadow-sm" noValidate onSubmit={submit} aria-label={joining ? "Ask to join" : "Request to be added"}>
      {error ? <p role="alert" className="text-sm font-medium text-red-700">{error}</p> : null}
      {FIELDS.map(({ name, label, autoComplete }) => (
        <div key={name} className="grid gap-1">
          <label className="text-sm font-semibold text-slate-800" htmlFor={`address-request-${name}`}>{joining && name === "email" ? "Email for your invitation" : label}</label>
          <input
            id={`address-request-${name}`}
            name={name}
            autoComplete={autoComplete}
            type={name === "email" ? "email" : "text"}
            aria-invalid={Boolean(fields[name])}
            className="min-h-11 rounded-lg border border-slate-300 px-3 text-base"
          />
          {fields[name] ? <small className="text-sm text-red-700">{fields[name]}</small> : null}
        </div>
      ))}
      <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white disabled:opacity-60">
        {saving ? "Checking…" : joining ? "Ask to join" : "Request to be added"}
      </button>
    </form>
  );
}
