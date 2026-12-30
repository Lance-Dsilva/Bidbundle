import "server-only";
/**
 * Missed recurring visits (#141). A visit still open after its service day is
 * missed: the resident, the provider and admins hear about it, and the provider
 * has two more days to do it. After that it closes without a charge. Runs in
 * the daily job, before email goes out. Safe to repeat.
 */
import { db } from "@/lib/server/db";
import { enqueueNotifications, type NotificationIntent } from "@/lib/server/notifications";
import { rateCardBillingEnabled } from "@/lib/server/rate-card-billing";
import { lockPlan } from "@/lib/server/recurring-plans";
import { stripeMode } from "@/lib/server/stripe-mode";
import { zonedDateKey } from "@/lib/server/timezone";
import { catchUpUntil, localServiceDate, visitPlans } from "@/lib/server/visit-dates";

const DAY = 86_400_000;
const OPEN = ["unscheduled", "scheduled", "en_route", "in_progress"] as const;
/** Two missed service days in this many days ask an admin to step in. */
export const REPEAT_DAYS = 30;
const NOTICE_DAYS = 3;

const longDay = (date: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export async function sweepMissedVisits(now = new Date()): Promise<{ missed: number; closed: number }> {
  const result = { missed: 0, closed: 0 };
  if (!rateCardBillingEnabled()) return result;
  // serviceDate is noon on the service day, so a day that has ended is at least 11 hours past it in every time zone.
  const days = await db.serviceOccurrence.findMany({
    where: { recurringPlanId: { not: null }, serviceDate: { lt: new Date(now.getTime() - 11 * 3_600_000) }, visits: { some: { status: { in: [...OPEN] }, recurringSubscriptionId: { not: null } } } },
    select: { id: true, recurringPlanId: true }, orderBy: { serviceDate: "asc" }, take: 200,
  });
  for (const { id, recurringPlanId } of days) {
    const changed = await db.$transaction(async (tx) => {
      const plan = await lockPlan(tx, recurringPlanId!);
      const none = { missed: 0, closed: 0 };
      if (plan.stripeMode !== stripeMode()) return none;
      const day = await tx.serviceOccurrence.findUniqueOrThrow({ where: { id } });
      const date = localServiceDate(day)!, today = zonedDateKey(now, plan.timezone);
      if (date >= today) return none;
      const open = { occurrenceId: id, recurringSubscriptionId: { not: null }, status: { in: [...OPEN] } };
      const late = (await tx.serviceVisit.findMany({ where: { ...open, missedAt: { not: null } }, select: { id: true, missedAt: true } })).filter((visit) => catchUpUntil(plan, date, visit.missedAt!) < today);
      const closed = late.length
        ? await tx.serviceVisit.updateMany({ where: { ...open, id: { in: late.map((visit) => visit.id) } }, data: { status: "skipped", statusChangedAt: now, completionNote: "Missed by the provider. Not charged." } })
        : { count: 0 };
      const missed = await tx.serviceVisit.updateMany({ where: { ...open, missedAt: null }, data: { missedAt: now } });
      return { missed: missed.count, closed: closed.count };
    }, { timeout: 20_000 });
    result.missed += changed.missed;
    result.closed += changed.closed;
  }
  await sendMissedNotices(now);
  return result;
}

/** Read back from the saved visits, so a run that stopped half-way is finished by the next one. */
async function sendMissedNotices(now: Date) {
  const days = await db.serviceOccurrence.findMany({
    where: { recurringPlanId: { not: null }, visits: { some: { missedAt: { not: null }, OR: [{ missedAt: { gte: new Date(now.getTime() - NOTICE_DAYS * DAY) } }, { statusChangedAt: { gte: new Date(now.getTime() - NOTICE_DAYS * DAY) } }] } } },
    include: {
      visits: { where: { missedAt: { not: null } }, select: { id: true, status: true, missedAt: true, skippedByResidentAt: true, billingPayerUserId: true, unit: { select: { label: true } } } },
      agreement: { select: { provider: { select: { id: true, email: true, providerProfile: { select: { companyName: true } } } }, request: { select: { title: true } }, community: { select: { name: true } } } },
    },
  });
  if (!days.length) return;
  const [plans, payers, admins] = await Promise.all([
    visitPlans(days.map((day) => day.recurringPlanId)),
    db.user.findMany({ where: { id: { in: [...new Set(days.flatMap((day) => day.visits.map((visit) => visit.billingPayerUserId!)))] } }, select: { id: true, email: true } }),
    db.user.findMany({ where: { role: "admin", adminAccess: { status: "active" } }, select: { id: true, email: true } }),
  ]);
  const intents: NotificationIntent[] = [];
  const send = (user: { id: string; email: string } | undefined, key: string, title: string, body: string, linkPath: string) => {
    if (user) intents.push({ userId: user.id, email: user.email, kind: "visit", emailPolicy: "required", title, body, linkPath, dedupeKey: `missed:${key}:${user.id}` });
  };
  for (const day of days) {
    const { provider, request, community } = day.agreement;
    const date = localServiceDate(day)!, by = longDay(catchUpUntil(plans.get(day.recurringPlanId!)!, date, day.visits[0].missedAt!));
    const service = `${request.title} at ${community.name}`;
    const company = provider.providerProfile?.companyName ?? "The provider";
    const open = day.visits.filter((visit) => OPEN.some((status) => status === visit.status));
    const homes = (count: number) => (count === 1 ? "1 home" : `${count} homes`);
    for (const visit of day.visits) {
      const payer = payers.find((user) => user.id === visit.billingPayerUserId);
      if (open.includes(visit)) send(payer, visit.id, `Your ${request.title} visit was missed`, `${company} did not complete the visit on ${longDay(date)}. You are not charged for a missed visit. We asked them to come by ${by}. If they do, it is billed as usual.`, "/app/homeowner/community");
      else if (visit.status === "skipped" && !visit.skippedByResidentAt) send(payer, `closed:${visit.id}`, `Your missed ${request.title} visit is closed`, `${company} did not make up the visit from ${longDay(date)}, so you are not charged for it. Later visits stay as planned.`, "/app/homeowner/community");
    }
    if (open.length) {
      const list = open.map((visit) => visit.unit?.label ?? "a home").slice(0, 20).join(", ");
      send(provider, day.id, `You missed ${homes(open.length)} on ${longDay(date)}`, `These visits for ${service} are not marked complete: ${list}. Complete them by the end of ${by}, with photos where they are needed. After that they close, and you are not paid for them.`, "/app/provider/schedule");
    }
    for (const admin of admins) send(admin, day.id, `${company} missed ${homes(day.visits.length)}`, `${service}, ${longDay(date)}. The residents and the provider were told. The provider has until the end of ${by} to complete the visits.`, "/app/admin/missed-visits");
  }
  // Two missed days within 30 days, counted by the days themselves.
  for (const planId of new Set(days.map((day) => day.recurringPlanId!))) {
    const mine = days.filter((day) => day.recurringPlanId === planId).sort((a, b) => a.serviceDate.getTime() - b.serviceDate.getTime()).at(-1)!;
    const count = await missedDays(planId, mine.serviceDate);
    if (count < 2) continue;
    const company = mine.agreement.provider.providerProfile?.companyName ?? "The provider";
    for (const admin of admins) send(admin, `repeat:${mine.id}`, `${company} missed ${count} service days in ${REPEAT_DAYS} days`, `${mine.agreement.request.title} at ${mine.agreement.community.name}. Warn the provider, or move the homes to a backup provider.`, "/app/admin/backup-providers");
  }
  await enqueueNotifications(intents);
}

const missedDays = (planId: string, until: Date) => db.serviceOccurrence.count({ where: { recurringPlanId: planId, serviceDate: { gt: new Date(until.getTime() - REPEAT_DAYS * DAY), lte: until }, visits: { some: { missedAt: { not: null } } } } });

export type MissedDayRow = { id: string; service: string; community: string; provider: string; providerEmail: string; date: string; homes: Array<{ label: string; outcome: "waiting" | "completed late" | "not done" }>; recentMissedDays: number };

/** Admin view. The caller has checked the admin role. */
export async function listMissedDays(): Promise<MissedDayRow[]> {
  const days = await db.serviceOccurrence.findMany({
    where: { recurringPlanId: { not: null }, visits: { some: { missedAt: { not: null } } } }, orderBy: { serviceDate: "desc" }, take: 100,
    include: {
      visits: { where: { missedAt: { not: null } }, select: { status: true, unit: { select: { label: true } } }, orderBy: { id: "asc" } },
      agreement: { select: { provider: { select: { email: true, providerProfile: { select: { companyName: true } } } }, request: { select: { title: true } }, community: { select: { name: true } } } },
    },
  });
  const counts = await Promise.all(days.map((day) => missedDays(day.recurringPlanId!, day.serviceDate)));
  return days.map((day, index) => ({
    id: day.id, service: day.agreement.request.title, community: day.agreement.community.name, provider: day.agreement.provider.providerProfile?.companyName ?? "Provider", providerEmail: day.agreement.provider.email, date: localServiceDate(day)!,
    homes: day.visits.map((visit) => ({ label: visit.unit?.label ?? "Home", outcome: visit.status === "completed" ? "completed late" as const : OPEN.some((status) => status === visit.status) ? "waiting" as const : "not done" as const })),
    recentMissedDays: counts[index],
  }));
}
