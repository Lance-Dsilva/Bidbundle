import "server-only";
/**
 * Emails and in-app notices about ongoing services (#139): joined, first visit
 * dates, left, provider ending, receipts and the provider's monthly payout.
 *
 * Notices are worked out from what is recorded, and each event has one key, so
 * sending is safe to repeat. A change sends its notices right away; the daily
 * job looks back three days and sends any that were missed.
 */
import type { NotificationIntent } from "@/lib/server/notifications";
import { chargeFeeConfig } from "@/lib/server/charge-fee-config";
import { db } from "@/lib/server/db";
import { stripeMode } from "@/lib/server/stripe-mode";
import { neighborTierLabel, snapshotDisplay, PRICE_UNIT_SHORT_LABELS } from "@/lib/service-templates/display";
import { residentTierQuotes } from "@/lib/service-templates/resident-quote";
import { serviceTemplateSchema, type RateCard } from "@/lib/service-templates/schema";

const LOOK_BACK_MS = 3 * 86_400_000;
const LIMIT = 500;
const RESIDENT_PAGE = "/app/homeowner/community";
const PROVIDER_PAGE = "/app/provider/dashboard";

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const longDay = (key: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));
const weekday = (key: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));
const monthName = (key: string) => new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));

/** Whose changes to look at. Empty: everyone's. */
export type NoticeScope = { payerUserId?: string; agreementId?: string };
type Person = { id: string; email: string };
const to = (person: Person, notice: Omit<NotificationIntent, "userId" | "email" | "dedupeKey" | "kind"> & { key: string; kind?: NotificationIntent["kind"] }): NotificationIntent => {
  const { key, ...rest } = notice;
  return { kind: "account", ...rest, userId: person.id, email: person.email, dedupeKey: `service:${key}:${person.id}` };
};
const person = { select: { id: true, email: true } } as const;

async function services(agreementIds: string[]) {
  const [agreements, plans] = await Promise.all([
    db.serviceAgreement.findMany({
      where: { id: { in: agreementIds } },
      select: { id: true, provider: { select: { id: true, email: true, fullName: true, providerProfile: { select: { companyName: true } } } }, community: { select: { name: true } }, rateCard: { select: { templateSnapshot: true, rateCard: true } } },
    }),
    db.recurringPlan.findMany({ where: { agreementId: { in: agreementIds }, pricingSource: "rate_card" }, select: { id: true, agreementId: true, anchorDate: true, status: true } }),
  ]);
  return new Map(agreements.flatMap((row) => {
    const display = snapshotDisplay(row.rateCard?.templateSnapshot);
    const template = serviceTemplateSchema.safeParse(row.rateCard?.templateSnapshot);
    if (!display || !template.success) return [];
    return [[row.id, {
      name: display.displayName, community: row.community.name, provider: { id: row.provider.id, email: row.provider.email }, providerName: row.provider.providerProfile?.companyName ?? row.provider.fullName,
      plan: plans.find((plan) => plan.agreementId === row.id) ?? null, template: template.data, rateCard: row.rateCard!.rateCard as RateCard,
    }] as const];
  }));
}

/** Homes moved to a backup provider (#141) get one notice about the move, not the usual ones for joining, card and leaving. */
async function moves(agreementIds: string[]) {
  const rows = await db.serviceReplacement.findMany({ where: { OR: [{ fromAgreementId: { in: agreementIds } }, { toAgreementId: { in: agreementIds } }] } });
  if (!rows.length) return { arrived: () => false, handedOver: () => false };
  const homes = await db.serviceTemplateEnrollment.findMany({ where: { agreementId: { in: rows.flatMap((row) => [row.fromAgreementId, row.toAgreementId]) } }, select: { agreementId: true, unitId: true, payerUserId: true, status: true, joinedAt: true } });
  type Home = { agreementId: string; unitId: string; payerUserId: string; joinedAt: Date };
  const same = (a: Omit<Home, "joinedAt">, b: Omit<Home, "joinedAt">) => a.unitId === b.unitId && a.payerUserId === b.payerUserId;
  return {
    /** Created by the move itself, in the same transaction as the replacement. */
    arrived: (home: Home) => rows.some((row) => row.toAgreementId === home.agreementId && Math.abs(home.joinedAt.getTime() - row.createdAt.getTime()) < 60_000 && homes.some((old) => old.agreementId === row.fromAgreementId && same(old, home))),
    /** Left the old provider because the new one took over, and still has the new one. */
    handedOver: (home: Home) => rows.some((row) => row.fromAgreementId === home.agreementId && homes.some((next) => next.agreementId === row.toAgreementId && next.status === "active" && same(next, home))),
  };
}

async function replacementNotices(scope: NoticeScope, since: Date): Promise<NotificationIntent[]> {
  const rows = await db.serviceReplacement.findMany({ where: { createdAt: { gte: since }, ...(scope.agreementId ? { fromAgreementId: scope.agreementId } : {}) }, orderBy: { createdAt: "asc" }, take: LIMIT });
  if (!rows.length) return [];
  const ids = rows.flatMap((row) => [row.fromAgreementId, row.toAgreementId]);
  const [known, homes, cards] = await Promise.all([
    services(ids),
    db.serviceTemplateEnrollment.findMany({ where: { agreementId: { in: ids }, status: "active" }, select: { id: true, agreementId: true, unitId: true, payerUserId: true, joinedAt: true, unit: { select: { label: true } }, payer: person } }),
    db.recurringSubscription.findMany({ where: { movedFromId: { not: null }, status: "active", planId: { in: (await db.recurringPlan.findMany({ where: { agreementId: { in: ids } }, select: { id: true } })).map((plan) => plan.id) } }, select: { enrollmentId: true } }),
  ]);
  return rows.flatMap((row): NotificationIntent[] => {
    const old = known.get(row.fromAgreementId), next = known.get(row.toAgreementId);
    if (!old || !next) return [];
    const day = longDay(row.startDate), service = `${old.name} at ${old.community}`;
    const joined = homes.filter((home) => home.agreementId === row.toAgreementId);
    const leaving = homes.filter((home) => home.agreementId === row.fromAgreementId);
    const moved = leaving.flatMap((home) => joined.filter((other) => other.unitId === home.unitId && other.payerUserId === home.payerUserId));
    const behind = leaving.filter((home) => !joined.some((other) => other.unitId === home.unitId && other.payerUserId === home.payerUserId));
    const labels = moved.map((home) => home.unit.label);
    return [
      ...moved.map((home) => {
        const hasCard = cards.some((card) => card.enrollmentId === home.id);
        return to(home.payer, { key: `replaced:${row.id}`, emailPolicy: "required", linkPath: RESIDENT_PAGE, title: `${next.providerName} takes over your ${old.name} on ${day}`,
          body: `${next.providerName} replaces ${old.providerName} for ${service}. ${next.providerName} visits on ${weekday(row.startDate)}s, starting ${day}. ${next.providerName}’s prices are the same or lower. ${hasCard ? "Your home is moved for you, and your saved card is used for completed visits, as before." : "Your sign-up is moved for you. Save a card to get visits."} If you don’t want the new provider, open the service and leave it. You can leave at once, at no cost.` });
      }),
      ...behind.map((home) => to(home.payer, { key: `replaced-ends:${row.id}`, emailPolicy: "required", linkPath: RESIDENT_PAGE, title: `${service} is changing provider`,
        body: `${next.providerName} replaces ${old.providerName} on ${day}. Your home was not moved, because of an unpaid bill or a change to your home or account. Your visits with ${old.providerName} end by then. To keep the service, pay any unpaid bill, then join ${next.providerName}’s service from your community page.` })),
      to(old.provider, { key: `replaced-from:${row.id}`, emailPolicy: "required", linkPath: PROVIDER_PAGE, title: `${service} moves to another provider`, body: `Bundleen chose another provider for ${service}. Please do every visit planned before ${day}, and none from that day on. You are paid for every visit you complete.` }),
      to(next.provider, { key: `replaced-to:${row.id}`, emailPolicy: "required", linkPath: PROVIDER_PAGE, title: `You take over ${service} on ${day}`, body: `${moved.length === 1 ? "1 home moves" : `${moved.length} homes move`} to you${labels.length ? `: ${labels.slice(0, 20).join(", ")}${labels.length > 20 ? " and more" : ""}` : ""}. Homes with a saved card get visits from ${day}. They appear in your schedule before then.` }),
    ];
  });
}

async function signupNotices(scope: NoticeScope, since: Date): Promise<NotificationIntent[]> {
  const rows = await db.serviceTemplateEnrollment.findMany({
    where: { ...scope, OR: [{ joinedAt: { gte: since } }, { cancelledAt: { gte: since } }] },
    orderBy: { joinedAt: "asc" }, take: LIMIT,
    select: { id: true, agreementId: true, unitId: true, payerUserId: true, joinedAt: true, status: true, answers: true, unit: { select: { label: true } }, payer: person },
  });
  if (!rows.length) return [];
  const [move, known, subscriptions] = await Promise.all([
    moves([...new Set(rows.map((row) => row.agreementId))]),
    services([...new Set(rows.map((row) => row.agreementId))]),
    db.recurringSubscription.findMany({ where: { enrollmentId: { in: rows.map((row) => row.id) }, cardVerifiedAt: { not: null } }, select: { enrollmentId: true } }),
  ]);
  return rows.flatMap((row): NotificationIntent[] => {
    const service = known.get(row.agreementId);
    if (!service || (row.status === "active" ? move.arrived(row) : move.handedOver(row))) return [];
    const home = `${row.unit.label}, ${service.community}`;
    const hadCard = subscriptions.some((sub) => sub.enrollmentId === row.id);
    // Once visits are scheduled, a home matters to the provider when it saves a card.
    const providerKnows = (hadCard || !service.plan) && service.plan?.status !== "ended";
    if (row.status !== "active") {
      return [
        to(row.payer, {
          key: `left:${row.id}`, emailPolicy: "required", linkPath: RESIDENT_PAGE, title: `Your ${service.name} sign-up has ended`,
          body: hadCard
            ? `Billing for ${service.name} at ${home} has stopped, and visits that have not started are cancelled. If visits were completed since your last bill, you get one more bill for those visits only.`
            : `You are signed out of ${service.name} at ${home}. You had no card saved for it, so there is nothing to pay.`,
        }),
        ...(providerKnows ? [to(service.provider, { key: `home-left:${row.id}`, emailPolicy: "required", linkPath: PROVIDER_PAGE, title: `A home left ${service.name}`, body: `${home} left ${service.name}. Please do not visit it any more, unless you had already started today's visit. You are paid for every visit you completed.` })] : []),
      ];
    }
    const unit = PRICE_UNIT_SHORT_LABELS[service.template.priceUnit];
    const tiers = residentTierQuotes(service.template, service.rateCard, row.answers as Record<string, string>, chargeFeeConfig()).map((tier) => `${neighborTierLabel(tier)}: ${money(tier.totalCents)}`).join("; ");
    const next = service.plan ? `Visits start after you save a card. The first service day is ${longDay(service.plan.anchorDate)}.` : "We will email you when your provider sets the first service day.";
    return [
      to(row.payer, {
        key: `joined:${row.id}`, linkPath: RESIDENT_PAGE, title: `You joined ${service.name}`,
        body: `You joined ${service.name} at ${home}. Joining costs nothing: you pay only for completed visits. Your price ${unit}, including Bundleen’s fee, depends on how many homes sign up. ${tiers}. ${next} You can leave any time.`,
      }),
      ...(service.plan ? [] : [to(service.provider, { key: `home-joined:${row.id}`, linkPath: PROVIDER_PAGE, title: `A home joined ${service.name}`, body: `${home} joined ${service.name}. Set the first service day when you are ready to start.` })]),
    ];
  });
}

async function cardNotices(scope: NoticeScope, since: Date): Promise<NotificationIntent[]> {
  const rows = await db.recurringSubscription.findMany({
    where: { ...(scope.payerUserId ? { payerUserId: scope.payerUserId } : {}), status: "active", enrollmentId: { not: null }, movedFromId: null, cardVerifiedAt: { gte: since } },
    orderBy: { cardVerifiedAt: "asc" }, take: LIMIT, select: { id: true, planId: true, payerUserId: true, unitId: true, startDate: true },
  });
  if (!rows.length) return [];
  const [plans, payers, units] = await Promise.all([
    db.recurringPlan.findMany({ where: { id: { in: rows.map((row) => row.planId) }, ...(scope.agreementId ? { agreementId: scope.agreementId } : {}) }, select: { id: true, agreementId: true } }),
    db.user.findMany({ where: { id: { in: rows.map((row) => row.payerUserId) } }, select: { id: true, email: true } }),
    db.communityUnit.findMany({ where: { id: { in: rows.map((row) => row.unitId) } }, select: { id: true, label: true } }),
  ]);
  const known = await services([...new Set(plans.map((plan) => plan.agreementId))]);
  return rows.flatMap((row): NotificationIntent[] => {
    const service = known.get(plans.find((plan) => plan.id === row.planId)?.agreementId ?? "");
    const payer = payers.find((user) => user.id === row.payerUserId), unit = units.find((entry) => entry.id === row.unitId);
    if (!service || !payer || !unit) return [];
    return [
      to(payer, { key: `card:${row.id}`, linkPath: RESIDENT_PAGE, title: `Your ${service.name} visits start ${longDay(row.startDate)}`, body: `Your card is saved. ${service.providerName} visits ${service.community} on ${weekday(row.startDate)}s, and your first visit is on or after ${longDay(row.startDate)}. You are charged once a month, after the month ends, for completed visits only.` }),
      to(service.provider, { key: `home-ready:${row.id}`, linkPath: PROVIDER_PAGE, title: `A home joined ${service.name}`, body: `${unit.label}, ${service.community} joined ${service.name}. Its first visit is on or after ${longDay(row.startDate)}. Its details and access notes are with your scheduled visits.` }),
    ];
  });
}

async function scheduleNotices(scope: NoticeScope, since: Date): Promise<NotificationIntent[]> {
  const plans = await db.recurringPlan.findMany({
    where: { ...(scope.agreementId ? { agreementId: scope.agreementId } : {}), pricingSource: "rate_card", OR: [{ acceptedAt: { gte: since }, status: "active" }, { endRequestedAt: { gte: since } }] },
    orderBy: { createdAt: "asc" }, take: LIMIT, select: { id: true, agreementId: true, anchorDate: true, endEffectiveDate: true },
  });
  if (!plans.length) return [];
  // A replaced provider's homes hear who takes over instead.
  const replaced = await db.serviceReplacement.findMany({ where: { fromAgreementId: { in: plans.map((plan) => plan.agreementId) } }, select: { fromAgreementId: true } });
  const [known, homes] = await Promise.all([
    services(plans.map((plan) => plan.agreementId)),
    db.serviceTemplateEnrollment.findMany({ where: { agreementId: { in: plans.map((plan) => plan.agreementId) }, status: "active", ...(scope.payerUserId ? { payerUserId: scope.payerUserId } : {}) }, select: { agreementId: true, payer: person } }),
  ]);
  return homes.flatMap((home): NotificationIntent[] => {
    const plan = plans.find((row) => row.agreementId === home.agreementId)!, service = known.get(home.agreementId);
    if (!service || replaced.some((row) => row.fromAgreementId === plan.agreementId)) return [];
    return [plan.endEffectiveDate
      ? to(home.payer, { key: `ending:${plan.id}`, emailPolicy: "required", linkPath: RESIDENT_PAGE, title: `${service.name} is ending at ${service.community}`, body: `${service.providerName} is ending ${service.name}. The last visits are before ${longDay(plan.endEffectiveDate)}. Billing stops then, and you pay only for completed visits.` })
      : to(home.payer, { key: `first-day:${plan.id}`, emailPolicy: "required", linkPath: RESIDENT_PAGE, title: `${service.name} starts ${longDay(plan.anchorDate)}`, body: `${service.providerName} visits ${service.community} on ${weekday(plan.anchorDate)}s, starting ${longDay(plan.anchorDate)}. Save a card to get visits at your home. Nothing is charged when you save it. You pay once a month, for completed visits only.` })];
  });
}

/** In the app only: Stripe emails its own receipt for each payment. */
async function receiptNotices(since: Date): Promise<NotificationIntent[]> {
  const charges = await db.recurringCharge.findMany({ where: { stripeMode: stripeMode(), paidAt: { gte: since } }, orderBy: { paidAt: "asc" }, take: LIMIT, select: { id: true, planId: true, payerUserId: true, localMonth: true, amountCents: true, platformFeeCents: true, cashAmountCents: true } });
  return charges.map((charge) => ({
    userId: charge.payerUserId, email: null, kind: "account", linkPath: `/app/recurring-plans/${encodeURIComponent(charge.planId)}`, dedupeKey: `service:receipt:${charge.id}:${charge.payerUserId}`,
    title: `Your ${monthName(charge.localMonth)} payment went through`,
    body: `You paid ${money(charge.cashAmountCents ?? charge.amountCents)} for completed visits in ${monthName(charge.localMonth)}, including Bundleen’s fee of ${money(charge.platformFeeCents)}. Open the service to see the receipt.`,
  }));
}

/** What each provider was sent last calendar month (UTC). Sent once, in the first days of the next month. */
async function payoutNotices(now: Date): Promise<NotificationIntent[]> {
  if (now.getUTCDate() > 5) return [];
  const until = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)), from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const totals = await db.recurringCharge.groupBy({ by: ["providerUserId"], where: { stripeMode: stripeMode(), stripeTransferId: { not: null }, transferAttemptedAt: { gte: from, lt: until } }, _sum: { transferAmountCents: true }, _count: { _all: true } });
  if (!totals.length) return [];
  const providers = await db.user.findMany({ where: { id: { in: totals.map((row) => row.providerUserId) } }, select: { id: true, email: true } });
  const month = from.toISOString().slice(0, 7);
  return totals.flatMap((row): NotificationIntent[] => {
    const provider = providers.find((user) => user.id === row.providerUserId);
    if (!provider || !row._sum.transferAmountCents) return [];
    return [to(provider, { key: `payout:${month}`, linkPath: PROVIDER_PAGE, title: `Your ${monthName(month)} payouts`, body: `Bundleen sent ${money(row._sum.transferAmountCents)} to your Stripe account in ${monthName(month)}, for ${row._count._all} ${row._count._all === 1 ? "bill" : "bills"}. Stripe then pays it to your bank.` })];
  });
}

async function send(intents: NotificationIntent[]) {
  if (!intents.length) return 0;
  const { enqueueNotifications } = await import("@/lib/server/notifications");
  await enqueueNotifications(intents);
  return intents.length;
}

/** Right after a change is saved. A failure is left for the daily job, never shown to the person. */
export async function sendServiceNotices(scope: NoticeScope) {
  try {
    const since = new Date(Date.now() - LOOK_BACK_MS);
    await send((await Promise.all([signupNotices(scope, since), cardNotices(scope, since), scope.agreementId ? scheduleNotices(scope, since) : [], scope.agreementId ? replacementNotices(scope, since) : []])).flat());
  } catch (error) {
    console.error("[service-notices] left for the daily job", { name: error instanceof Error ? error.name : "UnknownError" });
  }
}

/** Daily: everything of the last three days that was not sent yet. */
export async function sweepServiceNotices(now = new Date()) {
  const since = new Date(now.getTime() - LOOK_BACK_MS);
  return send((await Promise.all([signupNotices({}, since), cardNotices({}, since), scheduleNotices({}, since), replacementNotices({}, since), receiptNotices(since), payoutNotices(now)])).flat());
}
