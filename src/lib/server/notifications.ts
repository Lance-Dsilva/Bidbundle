import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { stripeMode } from "@/lib/server/stripe-mode";
import { notifyStripeTestPaymentProblem } from "@/lib/server/stripe-test-payment-notifications";
import "server-only";
import { STRIPE_TEST_VISIT_CHARGE } from "@/lib/stripe-test-charge-intent";
import { chargeStripeTestVisit } from "@/lib/server/stripe-test-payments";

import { createHash, randomUUID } from "node:crypto";

import { after } from "next/server";

import type { NotificationKind } from "@/generated/prisma/enums";
import { Prisma } from "@/generated/prisma/client";
import {
  REMINDER_OUTBOX_KIND,
  resolveBookingReminder,
} from "@/lib/server/amenity-reminders";
import { getEmailProvider, type EmailMessage } from "@/lib/server/email";
import { emailOptOut } from "@/lib/server/email-opt-out";
import { db } from "@/lib/server/db";
import { localServiceDate } from "@/lib/server/visit-dates";
import { resolveVisitReviewPrompt, VISIT_REVIEW_PROMPT_KIND } from "@/lib/server/visit-review-prompts";

/**
 * Durable, idempotent notifications.
 *
 * Services build notification + outbox rows with {@link buildNotificationOps}
 * and include them in the same `$transaction` batch as the domain change, so a
 * committed award always has its notification intent recorded. Actual email
 * delivery happens later in {@link deliverPendingOutbox}; a mail-provider
 * outage can never roll back or block a domain write.
 *
 * Every row carries a deterministic `dedupeKey`, and both `createMany` calls
 * use `skipDuplicates`, so retries, refreshes, and concurrent mutations
 * produce exactly one record per intended event.
 */

export type NotificationIntent = {
  userId: string;
  /** Recipient address for the email copy; omit for in-app only. */
  email?: string | null;
  /** Security/transactional mail can bypass a homeowner's general mail opt-out. */
  emailPolicy?: "respect_preference" | "required";
  /** Vendor invitations obey global outreach suppression at delivery. */
  vendorOutreach?: boolean;
  kind: NotificationKind;
  /** Select the configured sandbox origin, never a caller-provided URL. */
  emailLinkOrigin?: "stripe_test";
  title: string;
  body: string;
  linkPath?: string | null;
  /**
   * Deterministic identity of this event for this user. Two calls with the
   * same key are the same event; a genuine change must change the key.
   */
  dedupeKey: string;
};

/** Stable short hash for building dedupe keys out of mutable content. */
export function contentHash(parts: readonly (string | number | null)[]): string {
  return createHash("sha256").update(parts.map(String).join("|")).digest("hex").slice(0, 16);
}

const MAX_OUTBOX_ATTEMPTS = 8;

type BatchOp = Prisma.PrismaPromise<unknown>;

export function absoluteAppUrl(linkPath: string | null | undefined, origin?: "stripe_test"): string {
  if (origin === "stripe_test") {
    const configured = process.env.STRIPE_TEST_APP_URL;
    if (!configured) throw new Error("Sandbox notification origin is not configured");
    const url = new URL(configured);
    if (url.username || url.password || url.search || url.hash || (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) throw new Error("Invalid sandbox notification origin");
    return new URL(linkPath?.startsWith("/") && !linkPath.startsWith("//") ? linkPath : "/", url.origin).toString();
  }
  const path = linkPath?.startsWith("/") ? linkPath : "/";
  const configuredBase =
    process.env.APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.VERCEL_PROJECT_PRODUCTION_URL ??
    process.env.VERCEL_URL;
  if (!configuredBase) return path;
  const base = /^https?:\/\//i.test(configuredBase)
    ? configuredBase
    : `https://${configuredBase}`;
  try {
    return new URL(path, base).toString();
  } catch {
    return path;
  }
}

/**
 * Kicks the durable outbox after the current response has been sent. The
 * domain mutation therefore stays fast and independent of Resend, while the
 * email normally arrives immediately instead of waiting for a cron window.
 */
export function scheduleOutboxDrain(): void {
  try {
    after(async () => {
      try {
        await deliverPendingOutbox(100);
      } catch (error) {
        console.error("[outbox] real-time drain failed", {
          name: error instanceof Error ? error.name : "UnknownError",
        });
      }
    });
  } catch {
    // Service-level unit tests and maintenance scripts have no Next request
    // lifecycle. Their caller (or the scheduled recovery worker) owns draining.
  }
}

/**
 * Returns the `createMany` operations for a set of notification intents, ready
 * to be spread into the caller's `$transaction` batch.
 */
export function buildNotificationOps(intents: readonly NotificationIntent[], client: Prisma.TransactionClient = db): BatchOp[] {
  if (intents.length === 0) return [];

  const notificationRows = intents.map((intent) => ({
    id: randomUUID(),
    userId: intent.userId,
    kind: intent.kind,
    title: intent.title.slice(0, 200),
    body: intent.body.slice(0, 1_000),
    linkPath: intent.linkPath ?? null,
    dedupeKey: intent.dedupeKey,
  }));

  const outboxRows = intents
    .filter((intent) => Boolean(intent.email))
    .map((intent) => ({
      id: randomUUID(),
      kind: "notification_email",
      dedupeKey: `email:${intent.dedupeKey}`,
      payload: {
        to: intent.email as string,
        ...(intent.vendorOutreach ? { vendorOutreach: true } : {}),
        ...(intent.emailPolicy === "required" || intent.vendorOutreach ? {} : { optOutUserId: intent.userId }),
        subject: intent.title.slice(0, 200),
        text: `${intent.body.slice(0, 1_000)}\n\nOpen Bundleen: ${absoluteAppUrl(intent.linkPath, intent.emailLinkOrigin)}`,
      },
      updatedAt: new Date(),
    }));

  const ops: BatchOp[] = [
    client.notification.createMany({ data: notificationRows, skipDuplicates: true }),
  ];
  if (outboxRows.length > 0) {
    ops.push(client.outboxEvent.createMany({ data: outboxRows, skipDuplicates: true }));
  }
  return ops;
}

/**
 * Applies the persisted homeowner email preference while always retaining the
 * in-app notification. Providers have separate job preferences and accounts
 * without a HomeownerProfile are unaffected.
 */
export async function buildPreferenceAwareNotificationOps(
  intents: readonly NotificationIntent[],
  client: Prisma.TransactionClient = db,
): Promise<BatchOp[]> {
  if (intents.length === 0) return [];

  const preferenceControlledIds = [
    ...new Set(
      intents
        .filter(
          (intent) => Boolean(intent.email) && intent.emailPolicy !== "required",
        )
        .map((intent) => intent.userId),
    ),
  ];
  const optedOut = new Set<string>();
  if (preferenceControlledIds.length > 0) {
    const profiles = await client.homeownerProfile.findMany({
      where: {
        userId: { in: preferenceControlledIds },
        notifyEmail: false,
        user: { role: "homeowner" },
      },
      select: { userId: true },
    });
    for (const profile of profiles) optedOut.add(profile.userId);
  }

  const ops = buildNotificationOps(
    intents.map((intent) =>
      optedOut.has(intent.userId) ? { ...intent, email: null } : intent,
    ),
    client,
  );
  if (intents.some((intent) => Boolean(intent.email))) scheduleOutboxDrain();
  return ops;
}

/** Queues a standalone notification outside another domain transaction. */
export async function enqueueNotifications(
  intents: readonly NotificationIntent[],
): Promise<void> {
  const ops = await buildPreferenceAwareNotificationOps(intents);
  if (ops.length > 0) await db.$transaction(ops);
}

const longDay = (date: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

/**
 * Materializes reminders for scheduled visits due in the next 24 hours, and
 * asks the provider to publish a day in the next 3 that has no plan yet.
 * Deterministic keys make the daily safety job safe to retry or overlap.
 */
export async function enqueueUpcomingServiceReminders(now = new Date()): Promise<number> {
  const horizon = new Date(now.getTime() + 24 * 60 * 60 * 1_000);
  const visits = await db.serviceVisit.findMany({
    where: {
      status: "scheduled",
      scheduledDate: { gt: now, lte: horizon },
      occurrence: { status: { in: ["planned", "in_progress"] }, agreement: { status: "active" } },
    },
    select: {
      id: true,
      scheduledDate: true,
      windowStart: true,
      windowEnd: true,
      // A stop is either an HOA unit or a neighbourhood homeowner. Both are
      // selected; exactly one is present on any given row.
      unitId: true,
      serviceLabel: true,
      serviceAddressLine1: true,
      unit: {
        select: {
          label: true,
          memberships: {
            where: { status: "active" },
            select: { user: { select: { id: true, email: true } } },
            take: 1,
          },
        },
      },
      homeowner: { select: { id: true, email: true } },
      occurrence: {
        select: {
          id: true,
          agreement: {
            select: {
              provider: { select: { id: true, email: true } },
              request: { select: { title: true } },
              community: {
                select: {
                  name: true,
                  type: true,
                  staffAssignments: {
                    where: {
                      role: { in: ["hoa_manager", "neighborhood_manager"] },
                      status: "active",
                    },
                    select: { user: { select: { id: true, email: true } } },
                    take: 1,
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const intents: NotificationIntent[] = [];
  // Residents hear about a visit, and photos can be added, only once the day is published.
  const unplanned = await db.serviceOccurrence.findMany({
    where: {
      status: "planned",
      schedulePublishedAt: null,
      serviceDate: { gt: new Date(now.getTime() - 24 * 60 * 60 * 1_000), lte: new Date(now.getTime() + 72 * 60 * 60 * 1_000) },
      agreement: { status: "active" },
      visits: { some: { status: "unscheduled" } },
    },
    select: {
      id: true,
      serviceDate: true,
      movedToDate: true,
      recurringLocalDate: true,
      agreement: { select: { provider: { select: { id: true, email: true } }, request: { select: { title: true } }, community: { select: { name: true } } } },
    },
  });
  for (const day of unplanned) {
    const { provider, request, community } = day.agreement;
    const date = localServiceDate(day) ?? day.serviceDate.toISOString().slice(0, 10);
    intents.push({
      userId: provider.id,
      email: provider.email,
      kind: "reminder",
      emailPolicy: "required",
      title: `Publish your plan for ${longDay(date)}`,
      body: `“${request.title}” at ${community.name}: open your schedule, put the homes in order and publish the day. Residents then see their visit, and you can add photos and mark visits complete.`,
      linkPath: "/app/provider/schedule",
      dedupeKey: `service-day-unpublished:${day.id}:${date}`,
    });
  }
  const occurrenceRecipients = new Set<string>();
  for (const visit of visits) {
    const agreement = visit.occurrence.agreement;
    const dateLabel = visit.scheduledDate?.toISOString().slice(0, 10) ?? "tomorrow";
    const dayText = visit.scheduledDate ? longDay(dateLabel) : "tomorrow";
    const window =
      visit.windowStart && visit.windowEnd
        ? ` between ${visit.windowStart} and ${visit.windowEnd}`
        : "";
    const resident = visit.unitId
      ? (visit.unit?.memberships[0]?.user ?? null)
      : visit.homeowner;
    const stopLabel = visit.unitId
      ? (visit.unit?.label ?? "your home")
      : (visit.serviceLabel ?? visit.serviceAddressLine1 ?? "your home");
    const residentLinkPath =
      agreement.community.type === "neighborhood"
        ? "/app/homeowner/neighbourhood"
        : "/app/homeowner/community";
    if (resident) {
      intents.push({
        userId: resident.id,
        email: resident.email,
        kind: "reminder",
        title: `Upcoming service at ${stopLabel}`,
        body: `“${agreement.request.title}” is scheduled for ${dayText}${window}.`,
        linkPath: residentLinkPath,
        dedupeKey: `service-reminder-resident:${visit.id}:${dateLabel}`,
      });
    }

    const providerKey = `${visit.occurrence.id}:${agreement.provider.id}`;
    if (!occurrenceRecipients.has(providerKey)) {
      occurrenceRecipients.add(providerKey);
      intents.push({
        userId: agreement.provider.id,
        email: agreement.provider.email,
        kind: "reminder",
        title: `Upcoming service day for ${agreement.community.name}`,
        body: `“${agreement.request.title}” is scheduled for ${dayText}. Review your route before starting.`,
        linkPath: "/app/provider/schedule",
        dedupeKey: `service-reminder-provider:${visit.occurrence.id}:${dateLabel}`,
      });
    }

    const manager = agreement.community.staffAssignments[0]?.user;
    const managerKey = manager ? `${visit.occurrence.id}:${manager.id}` : null;
    if (manager && managerKey && !occurrenceRecipients.has(managerKey)) {
      occurrenceRecipients.add(managerKey);
      intents.push({
        userId: manager.id,
        email: manager.email,
        kind: "reminder",
        title: `Upcoming service day for ${agreement.community.name}`,
        body: `“${agreement.request.title}” is scheduled for ${dayText}.`,
        linkPath:
          agreement.community.type === "neighborhood"
            ? "/app/homeowner/neighbourhood"
            : "/app/hoa/dashboard",
        dedupeKey: `service-reminder-manager:${visit.occurrence.id}:${dateLabel}`,
      });
    }
  }

  await enqueueNotifications(intents);
  return intents.length;
}

export type OutboxDrainResult = {
  claimed: number;
  delivered: number;
  failed: number;
};

function backoffMinutes(attempts: number): number {
  return Math.min(60, 2 ** attempts);
}

/** Sends an email the person may turn off: with an unsubscribe link, and not at all once they opted out. */
async function sendOptional(userId: string, message: EmailMessage) {
  const optOut = await emailOptOut(userId, absoluteAppUrl);
  if (optOut === "stopped") return { providerMessageId: null };
  return getEmailProvider().send({ ...message, ...(optOut ? { unsubscribe: optOut } : {}) });
}

/**
 * Drains due outbox events. Safe to call concurrently: each event is claimed
 * with an optimistic `updateMany` on its previous state, so two workers cannot
 * deliver the same event twice.
 */
export async function deliverPendingOutbox(limit = 25): Promise<OutboxDrainResult> {
  const now = new Date();
  const candidates = await db.$queryRaw<Array<{ id: string; kind: string; dedupeKey: string; payload: Prisma.JsonValue; attempts: number }>>(Prisma.sql`
    SELECT e.id, e.kind, e."dedupeKey", e.payload, e.attempts
    FROM "OutboxEvent" e
    WHERE e.status='pending' AND e."nextAttemptAt"<=${now}
      AND (e.kind<>${STRIPE_TEST_VISIT_CHARGE} OR (${stripeFeatureEnabled("PAYMENTS")} AND EXISTS (
        SELECT 1 FROM "ServiceVisit" v JOIN "ServiceOccurrence" o ON o.id=v."occurrenceId"
        JOIN "ServiceAgreement" g ON g.id=o."agreementId"
        WHERE v.id=e.payload->>'visitId' AND g."stripeMode"=${stripeMode()}
      )))
    ORDER BY e."nextAttemptAt", e.id LIMIT ${Math.min(Math.max(limit, 1), 100)}
  `);

  const result: OutboxDrainResult = { claimed: 0, delivered: 0, failed: 0 };
  if (candidates.length === 0) return result;

  for (const event of candidates) {
    const claim = await db.outboxEvent.updateMany({
      where: { id: event.id, status: "pending", attempts: event.attempts },
      data: {
        attempts: { increment: 1 },
        nextAttemptAt: new Date(now.getTime() + backoffMinutes(event.attempts + 1) * 60_000),
      },
    });
    if (claim.count === 0) continue;
    result.claimed += 1;

    try {
      let providerMessageId: string | null = null;

      if (event.kind === STRIPE_TEST_VISIT_CHARGE) {
        const payload = event.payload as { visitId?: unknown };
        if (typeof payload.visitId !== "string" || !payload.visitId) throw new Error("Invalid sandbox payment job");
        await chargeStripeTestVisit(payload.visitId);
        await notifyStripeTestPaymentProblem(payload.visitId);
      } else if (event.kind === "notification_email") {
        const payload = event.payload as { to?: string; subject?: string; text?: string; vendorOutreach?: boolean; optOutUserId?: string; requestId?: string; providerUserId?: string };
        if (!payload.to || !payload.subject || !payload.text) {
          throw new Error("outbox payload is incomplete");
        }
        const message = { to: payload.to, subject: payload.subject, text: payload.text, idempotencyKey: event.dedupeKey };
        const vendorInvitation = payload.vendorOutreach === true || (event.dedupeKey.startsWith("email:provider-bid-invite:") || event.dedupeKey.startsWith("email:provider-request-open:"));
        const delivery = vendorInvitation
          ? await (await import("@/lib/server/vendor-outreach")).dispatchRegisteredVendorEmail({ ...message, requestId: payload.requestId, providerUserId: payload.providerUserId })
          : payload.optOutUserId ? await sendOptional(payload.optOutUserId, message) : await getEmailProvider().send(message);
        providerMessageId = delivery.providerMessageId;
      } else if (event.kind === "vendor_outreach") {
        const payload = event.payload as { invitationId?: unknown; slot?: unknown };
        if (typeof payload.invitationId !== "string" || !payload.invitationId ||
            typeof payload.slot !== "number" || !Number.isInteger(payload.slot) || payload.slot < 0 || payload.slot > 2) {
          throw new Error("vendor outreach payload is incomplete");
        }
        const delivery = await (await import("@/lib/server/vendor-outreach")).dispatchVendorOutreach(payload.invitationId, payload.slot);
        providerMessageId = delivery.providerMessageId;
      } else if (event.kind === "board_vote_reminder") {
        await (await import("@/lib/server/board-review")).resolveBoardReminder(event.payload);
      } else if (event.kind === REMINDER_OUTBOX_KIND) {
        // A delayed reminder. The row's `nextAttemptAt` was its due time; the
        // booking is re-read now so a cancelled or moved reservation resolves
        // the event without sending anything.
        const outcome = await resolveBookingReminder(event.payload, absoluteAppUrl, now);
        if (outcome.kind === "sent" && outcome.email) {
          const { userId, ...email } = outcome.email;
          const delivery = await sendOptional(userId, { ...email, idempotencyKey: event.dedupeKey });
          providerMessageId = delivery.providerMessageId;
        }
      } else if (event.kind === VISIT_REVIEW_PROMPT_KIND) {
        const outcome = await resolveVisitReviewPrompt(event.payload, absoluteAppUrl, now);
        if (outcome.kind === "sent" && outcome.email) {
          const { userId, ...email } = outcome.email;
          const delivery = await sendOptional(userId, { ...email, idempotencyKey: event.dedupeKey });
          providerMessageId = delivery.providerMessageId;
        }
      } else {
        throw new Error(`unknown outbox kind ${event.kind}`);
      }

      if (providerMessageId && event.kind === "notification_email" &&
          ((event.payload as { vendorOutreach?: boolean }).vendorOutreach === true ||
           event.dedupeKey.startsWith("email:provider-bid-invite:") || event.dedupeKey.startsWith("email:provider-request-open:"))) {
        await db.outboxEvent.update({ where: { id: event.id }, data: { providerMessageId } });
        await (await import("@/lib/server/vendor-webhook")).reconcileVendorWebhookEvents(providerMessageId);
      }

      await db.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: "delivered",
          deliveredAt: new Date(),
          providerMessageId,
          lastError: null,
        },
      });
      result.delivered += 1;
    } catch (error) {
      const attemptsUsed = event.attempts + 1;
      await db.outboxEvent
        .update({
          where: { id: event.id },
          data: {
            lastError:
              error instanceof Error ? error.message.slice(0, 500) : "delivery failed",
            ...(attemptsUsed >= MAX_OUTBOX_ATTEMPTS ? { status: "failed" } : {}),
          },
        })
        .catch(() => undefined);
      result.failed += 1;
    }
  }

  return result;
}

/* ── Reading ─────────────────────────────────────────────────────────────── */

export async function listNotifications(userId: string, limit = 30) {
  const rows = await db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
    select: {
      id: true,
      kind: true,
      title: true,
      body: true,
      linkPath: true,
      readAt: true,
      createdAt: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    linkPath: row.linkPath,
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function markNotificationsRead(userId: string): Promise<void> {
  await db.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<boolean> {
  const result = await db.notification.updateMany({
    where: { id: notificationId, userId, readAt: null },
    data: { readAt: new Date() },
  });
  return result.count > 0;
}

export async function dismissNotification(userId: string, notificationId: string): Promise<boolean> {
  const result = await db.notification.deleteMany({
    where: { id: notificationId, userId },
  });
  return result.count > 0;
}
