"use client";

import { RENTER_CONFIRMATION, type HomeResidency } from "@/lib/home-residency";

/** "I own / I rent", plus the renter's confirmation. Read both with FormData. */
export function HomeResidencyFields({ value, onChange, disabled }: Readonly<{ value: HomeResidency | null; onChange: (value: HomeResidency) => void; disabled?: boolean }>) {
  return (
    <fieldset disabled={disabled}>
      <legend className="text-sm font-semibold text-[var(--ink-900)]">Do you own or rent this home?</legend>
      <div className="mt-1 flex flex-wrap gap-4">
        {(["own", "rent"] as const).map((option) => (
          <label key={option} className="flex min-h-11 items-center gap-2 text-sm">
            <input type="radio" name="residency" value={option} required checked={value === option} onChange={() => onChange(option)} />
            {option === "own" ? "I own" : "I rent"}
          </label>
        ))}
      </div>
      {value === "rent" ? (
        <label className="flex min-h-11 items-start gap-2 text-sm">
          <input type="checkbox" name="renterConfirmation" value={RENTER_CONFIRMATION} required className="mt-1" />
          {RENTER_CONFIRMATION}
        </label>
      ) : null}
      <p className="mt-1 text-xs text-[var(--muted)]">Your HOA does not see this answer.</p>
    </fieldset>
  );
}

export function homeResidencyInput(data: FormData) {
  return data.get("residency") === "rent"
    ? { residency: "rent" as const, confirmation: String(data.get("renterConfirmation") ?? "") }
    : { residency: "own" as const };
}
