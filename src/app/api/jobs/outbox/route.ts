import { sweepMinimumHomes } from "@/lib/server/minimum-homes";
import { sweepMissedVisits } from "@/lib/server/missed-visits";
import { sweepServiceNotices } from "@/lib/server/service-notices";
import { sweepSignedPapers } from "@/lib/server/signed-papers";
import { purgeExpiredAnonymousAnalytics } from "@/lib/server/anonymous-analytics";
import { purgeStaleAccessNotes, sealLegacyAccessNotes } from "@/lib/server/access-notes";
import { deliverOptionalProductAnalytics } from "@/lib/server/product-analytics";
import { runRecurringFinancialWorker } from "@/lib/server/recurring-financial-worker";
import { runRecurringPlanLifecycle } from "@/lib/server/recurring-plans";
import { generateHoaMonthlyStatements } from "@/lib/server/hoa-revenue-share";
import { reconcileQualityResolutions } from "@/lib/server/service-quality-resolution";
import { reconcileStripeTestRefunds } from "@/lib/server/stripe-test-refunds";
import { reconcileStripeTestPayments } from "@/lib/server/stripe-test-reconciliation";
import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import {
  deliverPendingOutbox,
  enqueueUpcomingServiceReminders,
} from "@/lib/server/notifications";
import { reconcileExpiredWindows } from "@/lib/server/neighborhood-market";
import { sweepProviderCredentialExpirations } from "@/lib/server/provider-credential-expiry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function matches(secret: string | undefined, header: string): boolean {
  if (!secret) return false;
  const expected = Buffer.from(secret);
  const provided = Buffer.from(header);
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

/** Vercel Cron sends `Authorization: Bearer ${CRON_SECRET}`; a manual worker
 * may use `OUTBOX_WORKER_SECRET` instead. Either grants access; nothing else. */
function isAuthorizedWorker(request: Request): boolean {
  const header =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    request.headers.get("x-outbox-secret") ??
    "";
  return matches(process.env.CRON_SECRET, header) || matches(process.env.OUTBOX_WORKER_SECRET, header);
}

async function drain(request: Request): Promise<NextResponse> {
  if (!isAuthorizedWorker(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  // The platform stops this job at 60 seconds. Payment steps start no new work after these marks.
  const started = Date.now();
  try {
    // Deadlines are advanced before reminders are queued, so a request whose
    // bidding window closed this minute is already `bidding_closed` when the
    // manager reads their notification. Every step is a conditional update, so
    // a manager clicking the same button concurrently changes zero rows rather
    // than transitioning twice.
    const reconciled = await reconcileExpiredWindows();
    const remindersQueued = await enqueueUpcomingServiceReminders();
    const credentials = await sweepProviderCredentialExpirations();
    let missedVisits: Awaited<ReturnType<typeof sweepMissedVisits>> | null = null;
    try { missedVisits = await sweepMissedVisits(); } catch { missedVisits = null; }
    let minimumHomes: Awaited<ReturnType<typeof sweepMinimumHomes>> | null = null;
    try { minimumHomes = await sweepMinimumHomes(); } catch { minimumHomes = null; }
    let serviceNotices = 0, serviceNoticesFailed = false;
    try { serviceNotices = await sweepServiceNotices(); } catch { serviceNoticesFailed = true; }
    let signedPapersFailed = false;
    try { await sweepSignedPapers(); } catch { signedPapersFailed = true; }
    const result = await deliverPendingOutbox(100);
    // Sandbox failures must not turn successful unrelated notification delivery into a failed job.
    let stripeTest: Awaited<ReturnType<typeof reconcileStripeTestPayments>> | null = null;
    try { stripeTest = await reconcileStripeTestPayments(50, started + 20_000); } catch { stripeTest = { processed: 0, refreshed: 0, failed: 1 }; }
    let stripeRefundsFailed = false;
    try { await reconcileStripeTestRefunds(); } catch { stripeRefundsFailed = true; }
    let qualityResolutionsFailed = false;
    try { await reconcileQualityResolutions(); } catch { qualityResolutionsFailed = true; }
    let hoaStatements: Awaited<ReturnType<typeof generateHoaMonthlyStatements>> | null = null;
    let hoaStatementsFailed = false;
    try { hoaStatements = await generateHoaMonthlyStatements(); hoaStatementsFailed = hoaStatements.failed > 0; } catch { hoaStatementsFailed = true; }
    let recurringPlans: Awaited<ReturnType<typeof runRecurringPlanLifecycle>> | null = null;
    try { recurringPlans = await runRecurringPlanLifecycle(); } catch { recurringPlans = { processed: 0, generated: 0, failed: 1 }; }
    let recurringFinancial: Awaited<ReturnType<typeof runRecurringFinancialWorker>> | null = null;
    try { recurringFinancial = await runRecurringFinancialWorker(started + 40_000); } catch { recurringFinancial = {prepared:0,reconciled:0,transferred:0,advanced:0,refunded:0,paused:0,resumed:0,failed:1}; }
    let analyticsCleanupFailed=false;
    try { await purgeExpiredAnonymousAnalytics(); } catch { analyticsCleanupFailed=true; }
    let accessNotesFailed = false;
    try { await sealLegacyAccessNotes(); await purgeStaleAccessNotes(); } catch { accessNotesFailed = true; }
    const analytics = await deliverOptionalProductAnalytics();
    return NextResponse.json({ accessNotesFailed, analyticsCleanupFailed, analytics, recurringPlans, recurringFinancial, hoaStatements, hoaStatementsFailed, qualityResolutionsFailed, ...result, missedVisits, missedVisitsFailed: missedVisits === null, minimumHomes, minimumHomesFailed: minimumHomes === null || minimumHomes.failed > 0, serviceNotices, serviceNoticesFailed, signedPapersFailed, remindersQueued, reconciled, credentials, stripeTest, stripeRefundsFailed });
  } catch (error) {
    console.error("[outbox] drain failed", {
      name: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({ error: "Outbox drain failed." }, { status: 500 });
  }
}

/**
 * Outbox drain endpoint. Delivery is idempotent and claim-based, so
 * overlapping invocations are safe. GET serves Vercel Cron; POST serves any
 * other scheduled worker.
 */
export function GET(request: Request): Promise<NextResponse> {
  return drain(request);
}

export function POST(request: Request): Promise<NextResponse> {
  return drain(request);
}
