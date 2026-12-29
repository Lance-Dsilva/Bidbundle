import "server-only";
/**
 * A monthly service below its minimum number of homes (#131). Residents hear
 * about it first. If it lasts 30 days, the provider hears that they may end the
 * service with the usual 30 days' notice. Nothing ends by itself. Runs in the
 * daily job, before email goes out. Safe to repeat.
 */
import { db } from "@/lib/server/db";
import { enqueueNotifications, type NotificationIntent } from "@/lib/server/notifications";
import { rateCardBillingEnabled } from "@/lib/server/rate-card-billing";
import { SERVED_HOMES } from "@/lib/server/rate-card-months";
import { lockPlan } from "@/lib/server/recurring-plans";
import { stripeMode } from "@/lib/server/stripe-mode";
import { addDaysToDateKey, daysBetweenDateKeys, zonedDateKey } from "@/lib/server/timezone";
import { MIN_GROUP_HOMES } from "@/lib/service-templates/schema";

export const BELOW_MINIMUM_DAYS = 30;
/** Residents who join later are not told about a notice from before their time. */
const NOTICE_DAYS = 3;

const longDay = (date: string) => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export async function sweepMinimumHomes(now = new Date()): Promise<{ below: number; failed: number }> {
  const result = { below: 0, failed: 0 };
  if (!rateCardBillingEnabled()) return result;
  const plans = await db.recurringPlan.findMany({ where: { pricingSource: "rate_card", status: "active", stripeMode: stripeMode() }, select: { id: true }, orderBy: { id: "asc" } });
  for (const { id } of plans) {
    try {
      const found = await db.$transaction(async (tx) => {
        const plan = await lockPlan(tx, id);
        const today = zonedDateKey(now, plan.timezone);
        if (plan.status !== "active" || today < plan.anchorDate) return null;
        const homes = await tx.recurringSubscription.count({ where: { planId: id, ...SERVED_HOMES } });
        const since = homes >= MIN_GROUP_HOMES ? null : plan.belowMinimumSince ?? today;
        if (since !== plan.belowMinimumSince) await tx.recurringPlan.update({ where: { id }, data: { belowMinimumSince: since } });
        return since ? { plan, homes, since, days: daysBetweenDateKeys(since, today) } : null;
      });
      if (!found) continue;
      result.below++;
      await tell(found);
    } catch (error) {
      result.failed++;
      console.error("[minimum-homes] plan failed", error instanceof Error ? error.name : "unknown");
    }
  }
  return result;
}

async function tell({ plan, homes, since, days }: { plan: { id: string; agreementId: string }; homes: number; since: string; days: number }) {
  const tellResidents = days <= NOTICE_DAYS || (days >= BELOW_MINIMUM_DAYS && days <= BELOW_MINIMUM_DAYS + NOTICE_DAYS);
  const reached = days >= BELOW_MINIMUM_DAYS;
  if (!tellResidents && !reached) return;
  const [agreement, subscriptions] = await Promise.all([
    db.serviceAgreement.findUniqueOrThrow({ where: { id: plan.agreementId }, select: { provider: { select: { id: true, email: true } }, request: { select: { title: true } }, community: { select: { name: true } } } }),
    tellResidents ? db.recurringSubscription.findMany({ where: { planId: plan.id, status: "active" }, select: { payerUserId: true } }) : [],
  ]);
  const payers = subscriptions.length ? await db.user.findMany({ where: { id: { in: subscriptions.map((row) => row.payerUserId) } }, select: { id: true, email: true } }) : [];
  const service = agreement.request.title, now = homes === 0 ? "No home is" : homes === 1 ? "1 home is" : `${homes} homes are`;
  const need = MIN_GROUP_HOMES - homes, more = need === 1 ? "1 more home" : `${need} more homes`;
  const notice = (user: { id: string; email: string }, key: string, title: string, body: string, linkPath: string): NotificationIntent =>
    ({ userId: user.id, email: user.email, kind: "account", emailPolicy: "required", title, body, linkPath, dedupeKey: `minimum-homes:${key}:${plan.id}:${since}:${user.id}` });
  await enqueueNotifications([
    ...payers.map((payer) => reached
      ? notice(payer, "reached", `${service} may end`, `${now} active, and the service has been below ${MIN_GROUP_HOMES} homes for ${BELOW_MINIMUM_DAYS} days. Your provider may now end it with 30 days’ notice. If they do, we tell you the last day. With ${more}, the service is back at its minimum.`, "/app/homeowner/community")
      : notice(payer, "below", `${service} needs ${more}`, `${now} active, and the service needs at least ${MIN_GROUP_HOMES}. Your visits continue as planned. If it stays below ${MIN_GROUP_HOMES} homes until ${longDay(addDaysToDateKey(since, BELOW_MINIMUM_DAYS))}, your provider may end it with 30 days’ notice. Neighbors who join help keep it going.`, "/app/homeowner/community")),
    ...(reached ? [notice(agreement.provider, "reached", `${service} has been below ${MIN_GROUP_HOMES} homes for ${BELOW_MINIMUM_DAYS} days`, `${now} active at ${agreement.community.name}. You may keep the service going, or end it with 30 days’ notice from its page. The residents were told.`, `/app/recurring-plans/${encodeURIComponent(plan.id)}`)] : []),
  ]);
}
