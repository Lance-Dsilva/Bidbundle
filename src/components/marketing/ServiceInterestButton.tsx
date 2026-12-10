"use client";

import { useState, type FormEvent } from "react";

import { ApiError, apiFetch } from "@/lib/api";
import { visitorServiceInterestSchema } from "@/lib/service-interest";

type Stage = "idle" | "form" | "saving" | "done";

/**
 * "I'm interested" on a coming-soon service (#127). A signed-in resident is
 * recorded from their session in one click; anyone else is asked for an email
 * and address so they can be matched to their community.
 */
export function ServiceInterestButton({ serviceKey, serviceName }: { serviceKey: string; serviceName: string }) {
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const tryResident = async () => {
    setStage("saving");
    setError(null);
    try {
      await apiFetch("/homeowner/service-interest", { method: "POST", body: JSON.stringify({ serviceKey }), cache: "no-store" });
      setStage("done");
    } catch (caught) {
      // Not signed in as a resident: ask for an email and address instead.
      if (caught instanceof ApiError && (caught.status === 401 || caught.status === 403)) {
        setStage("form");
        return;
      }
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      setStage("idle");
    }
  };

  const submitVisitor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parsed = visitorServiceInterestSchema.safeParse({
      serviceKey,
      email: String(data.get("email") ?? ""),
      addressLine1: String(data.get("addressLine1") ?? ""),
      postalCode: String(data.get("postalCode") ?? ""),
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0] ?? "form")] ??= issue.message;
      setFields(next);
      return;
    }
    setFields({});
    setError(null);
    setStage("saving");
    try {
      await apiFetch("/service-interest", { method: "POST", body: JSON.stringify(parsed.data), cache: "no-store" });
      setStage("done");
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields) setFields(caught.fields);
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      setStage("form");
    }
  };

  if (stage === "done") {
    return <p className="catalog-interest-done" role="status">Thanks — we&apos;ll tell you when {serviceName} launches.</p>;
  }

  if (stage === "form") {
    return (
      <form className="catalog-interest-form" noValidate onSubmit={submitVisitor} aria-label={`Get notified about ${serviceName}`}>
        {error ? <p role="alert">{error}</p> : null}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required aria-invalid={Boolean(fields.email)} />
        </label>
        {fields.email ? <small id="interest-email-error">{fields.email}</small> : null}
        <label>
          Street address
          <input name="addressLine1" autoComplete="address-line1" required aria-invalid={Boolean(fields.addressLine1)} />
        </label>
        {fields.addressLine1 ? <small id="interest-addressLine1-error">{fields.addressLine1}</small> : null}
        <label>
          ZIP code
          <input name="postalCode" autoComplete="postal-code" inputMode="numeric" required aria-invalid={Boolean(fields.postalCode)} />
        </label>
        {fields.postalCode ? <small id="interest-postalCode-error">{fields.postalCode}</small> : null}
        <button type="submit">Notify me</button>
      </form>
    );
  }

  return (
    <>
      {error ? <p role="alert">{error}</p> : null}
      <button className="catalog-interest" type="button" disabled={stage === "saving"} onClick={() => void tryResident()}>
        I&apos;m interested
      </button>
    </>
  );
}
