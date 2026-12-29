"use client";

import { useEffect, useState } from "react";
import { priceLadderProgress, type PriceLadderTier } from "@/lib/price-ladder";

/** Render only a persisted provider commitment, never a speculative discount. */
export function PriceLadder({ tiers, joinedHomes, currency = "usd", guaranteedPerHomeCents, enrollment, includesFee = false }: {
  tiers: PriceLadderTier[]; joinedHomes: number; currency?: string; guaranteedPerHomeCents?: number;
  /** True when the prices passed in are what a resident pays, with Bundleen’s fee. */
  includesFee?: boolean;
  /** Optional for existing public consumers; authenticated cards provide their persisted lifecycle. */
  enrollment?: { status: string; participantsLockedAt: string | null; enrollmentClosesAt: string | null };
}) {
  const deadline = enrollment?.enrollmentClosesAt ?? null;
  // Dated enrollment is read-only during SSR/hydration until the client verifies
  // its clock. One bounded timer closes idle cards without network polling.
  const [verifiedDeadline, setVerifiedDeadline] = useState<{ deadline: string; open: boolean } | null>(null);
  useEffect(() => {
    if (deadline === null) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      const remaining = new Date(deadline).getTime() - Date.now();
      setVerifiedDeadline({ deadline, open: remaining > 0 });
      if (remaining > 0) timer = setTimeout(check, Math.min(remaining, 2_147_483_647));
    };
    check();
    return () => clearTimeout(timer);
  }, [deadline]);
  const enrollmentOpen = enrollment == null || (
    enrollment.status === "collecting_interest" && enrollment.participantsLockedAt === null &&
    (deadline === null || (verifiedDeadline?.deadline === deadline && verifiedDeadline.open))
  );
  const checkingDeadline = enrollment?.status === "collecting_interest" && enrollment.participantsLockedAt === null && deadline !== null && verifiedDeadline?.deadline !== deadline;
  const progress = priceLadderProgress(tiers, joinedHomes);
  const currentIndex = Math.max(progress.currentIndex, guaranteedPerHomeCents == null ? -1 : progress.tiers.findIndex(tier => tier.perHomeCents === guaranteedPerHomeCents));
  const next = progress.tiers[currentIndex + 1] ?? null;
  const homesToNext = next ? next.minHomes - joinedHomes : null;
  const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  return <section aria-label="Group price ladder" className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-slate-800">
    <p className="font-semibold">{joinedHomes} {joinedHomes === 1 ? "home" : "homes"} joined</p>
    <ol className="my-3 space-y-2">
      {progress.tiers.map((tier, index) => <li key={tier.minHomes} aria-current={index === currentIndex ? "step" : undefined} className={index === currentIndex ? "font-bold text-teal-800" : "text-slate-600"}>
        {tier.minHomes}+ {tier.minHomes === 1 ? "home" : "homes"}: {money(tier.perHomeCents)} per home for the full service term{index === currentIndex ? (enrollmentOpen ? " — current price" : " — recorded group price") : ""}
      </li>)}
    </ol>
    {guaranteedPerHomeCents != null && guaranteedPerHomeCents < progress.current.perHomeCents ? <p className="font-semibold">{enrollmentOpen ? "Your protected group price:" : "Recorded protected group price:"} {money(guaranteedPerHomeCents)} per home for the full service term.</p> : null}
    {enrollmentOpen ? <><p role="status">{next ? `${homesToNext} more ${homesToNext === 1 ? "home" : "homes"} to unlock ${money(next.perHomeCents)}` : "Lowest group price unlocked"}</p>
    <p className="mt-2 text-xs">Your final price is set when enrollment closes and will never exceed the price confirmed when you join.</p>
    <p className="mt-1 text-xs">{includesFee ? "Prices shown include Bundleen’s fee." : "Prices shown are the provider’s. Bundleen’s fee is added to each charge and included in the maximum shown before joining."}</p></> : <p className="mt-2 text-xs">{checkingDeadline ? "Recorded provider-accepted prices for the full service term. Checking enrollment availability." : "Enrollment is closed. These are the recorded provider-accepted prices for the full service term; this summary does not confirm a booking or payment."}</p>}
  </section>;
}
