/**
 * Monthly billing from a rate card (#122 part 3), against real SQL guards.
 *
 * Time travel: the fixture puts its own clock_timestamp() ahead of the built-in
 * one on this suite's connections only, and moves Date with it. Every guard
 * runs as deployed. Only Stripe, storage and email delivery are replaced.
 */
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { RENTER_CONFIRMATION } from "@/lib/home-residency";

const injection = vi.hoisted(() => ({ db: null as PrismaClient | null }));
vi.mock("@/lib/server/db", () => ({ db: new Proxy({}, { get(_target, key) { const db = injection.db!; const value = Reflect.get(db, key); return typeof value === "function" ? value.bind(db) : value; } }) }));
const setups = vi.hoisted(() => new Map<string, { id: string; customer: string; metadata: Record<string, string> }>());
const money = vi.hoisted(() => ({ intents: new Map<string, Record<string, unknown>>(), transfers: [] as Array<Record<string, unknown>>, balance: 0, confirms: [] as string[], accept: new Set<string>() }));
vi.mock("stripe", () => ({ default: class {
  static errors = { StripeCardError: class extends Error {} };
  paymentIntents = {
    // Every card is declined unless a test accepts the payment.
    create: async (body: { metadata: Record<string, string> }) => { const intent = { ...body, id: `pi_${body.metadata.bundleenRecurringChargeId}`, livemode: false, status: "requires_confirmation", latest_charge: null }; money.intents.set(intent.id, intent); return intent; },
    retrieve: async (id: string) => ({ ...money.intents.get(id)! }),
    confirm: async (id: string, body: { payment_method: string }, options: { idempotencyKey: string }) => { money.confirms.push(options.idempotencyKey); const intent = { ...money.intents.get(id)!, ...(money.accept.has(id) ? { status: "succeeded", payment_method: body.payment_method, latest_charge: `ch_${id}` } : { status: "requires_payment_method", payment_method: null, latest_charge: "ch_declined" }) }; money.intents.set(id, intent); return intent; },
  };
  accounts = { retrieve: async (id: string) => ({ id, metadata: { bundleenProviderUserId: (await injection.db!.providerProfile.findFirstOrThrow({ where: { stripeTestAccountId: id } })).userId }, capabilities: { transfers: "active" }, payouts_enabled: true }) };
  balance = { retrieve: async () => ({ livemode: false, available: [{ currency: "usd", amount: money.balance }] }) };
  transfers = {
    list: async (query: { transfer_group: string }) => ({ data: money.transfers.filter((transfer) => transfer.transfer_group === query.transfer_group), has_more: false }),
    create: async (body: Record<string, unknown>) => { const transfer = { source_transaction: null, ...body, id: `tr_${money.transfers.length}`, livemode: false, amount_reversed: 0 }; money.transfers.push(transfer); return transfer; },
  };
  customers = { create: async (_body: unknown, options: { idempotencyKey: string }) => ({ id: `cus_${options.idempotencyKey.slice(-24)}`, livemode: false }) };
  setupIntents = {
    create: async (body: { customer: string; metadata: Record<string, string> }) => {
      const id = `seti_${body.metadata.bundleenRecurringSubscriptionId.replaceAll("-", "")}`;
      setups.set(id, { id, customer: body.customer, metadata: body.metadata });
      return { id, customer: body.customer, livemode: false, client_secret: `${id}_secret` };
    },
    retrieve: async (id: string) => {
      const setup = setups.get(id)!;
      return { ...setup, livemode: false, status: "succeeded", usage: "off_session", payment_method: { id: `pm_${id}`, type: "card", livemode: false, card: {}, customer: setup.customer } };
    },
  };
} }));
vi.mock("@vercel/blob", () => ({ put: vi.fn(async () => ({})), del: vi.fn(), get: vi.fn() }));
vi.mock("@/lib/server/notifications", async (original) => ({ ...await original<object>(), scheduleOutboxDrain: vi.fn() }));

import { moveOutOfHome, setHomeResidency } from "@/lib/server/home-residency";
import { getProviderHoaWorkspace, getResidentHoaHub } from "@/lib/server/hoa-market";
import { createNeighborInvite, getInviteStatus } from "@/lib/server/neighbor-invites";
import { getPublicCommunity, getPublicRequest, setRequestSharing } from "@/lib/server/public-request-sharing";
import { sweepMinimumHomes } from "@/lib/server/minimum-homes";
import { getResidentAccessNotes, saveResidentAccessNotes, viewAccessNotesAsAdmin } from "@/lib/server/access-notes";
import { listServiceInterestSummary, sendServiceLaunchNotices } from "@/lib/server/service-interest";
import { setServicePause } from "@/lib/server/service-pause";
import { salesTaxRule } from "@/lib/sales-tax";
import { awardBid, createHoaRequest, saveDayPlan, submitBid, updateVisitStatus } from "@/lib/server/hoa-market";
import { storeProviderCredential } from "@/lib/server/provider-credentials";
import { listSignedPapers, recordSignedPaper, sweepSignedPapers, withdrawSignedPaper } from "@/lib/server/signed-papers";
import { updateProviderAdministration } from "@/lib/server/providers-admin";
import { confirmEnrollmentBilling, listServicesToSchedule, setFirstServiceDate, startEnrollmentBilling } from "@/lib/server/rate-card-billing";
import { applyPaymentPause, listFailedPayments, resumeAfterPayment } from "@/lib/server/recurring-payment-pause";
import { getRecurringRecovery } from "@/lib/server/recurring-payment-recovery";
import { runRecurringFinancialWorker } from "@/lib/server/recurring-financial-worker";
import { reportServiceQuality, requestQualityResolution, visitProblems } from "@/lib/server/service-quality";
import { reconcileQualityResolution, reconcileQualityResolutions, scheduleProviderFix } from "@/lib/server/service-quality-resolution";
import { getProviderTestPaymentTotals } from "@/lib/server/stripe-test-payment-history";
import { chargeRecurringSource, getRecurringPaymentHistory, prepareRecurringCharge } from "@/lib/server/recurring-payments";
import { endRecurringPlan, generateRecurringMonth, proposeRecurringPlan, requestRecurringStop, runRecurringPlanLifecycle, sealRecurringMonth } from "@/lib/server/recurring-plans";
import { cancelServiceEnrollment, getServiceEnrollment, joinServiceEnrollment } from "@/lib/server/service-template-enrollment";
import { sweepServiceNotices } from "@/lib/server/service-notices";
import { listMissedDays, sweepMissedVisits } from "@/lib/server/missed-visits";
import { listReplaceableServices, replaceProvider } from "@/lib/server/service-replacement";
import { moveServiceDay, skipVisit } from "@/lib/server/visit-changes";
import { addDaysToDateKey } from "@/lib/server/timezone";
import { getServiceTemplate, SERVICE_TEMPLATES } from "@/lib/service-templates/catalog";
import { pricedQuestions } from "@/lib/service-templates/schema";
import { storeVisitPhoto } from "@/lib/server/visit-photos";
import { bidSubmitSchema, hoaRequestCreateSchema } from "@/lib/validation/hoa";

const POOL = { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } };
const plain = { pool_size: "standard", spa: "no" };
let db: PrismaClient;

beforeAll(async () => {
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL!, options: "-c search_path=fixture_clock,public,pg_catalog" });
  db = new PrismaClient({ adapter: new PrismaPg(pool, { disposeExternalPool: true }) });
  const [current] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database()::text AS name`;
  if (current.name !== "bundleen_issue56_test_recurring") throw new Error("Wrong fixture database");
  await db.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS fixture_clock`);
  await db.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS fixture_clock.travel (ahead interval NOT NULL)`);
  await db.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION fixture_clock.clock_timestamp() RETURNS timestamptz LANGUAGE sql VOLATILE AS $$ SELECT pg_catalog.clock_timestamp()+coalesce((SELECT ahead FROM fixture_clock.travel LIMIT 1),interval '0') $$`);
  injection.db = db;
});
afterEach(async () => { vi.stubEnv("PROVIDER_PAY_GUARANTEE", ""); await travel(null); });
afterAll(async () => { await db?.$disconnect(); });

/** Moves both clocks to noon in Los Angeles on this date. */
async function travel(date: string | null) {
  vi.useRealTimers();
  await db.$executeRawUnsafe(`DELETE FROM fixture_clock.travel`);
  if (!date) return;
  const target = new Date(`${date}T20:00:00Z`);
  await db.$executeRawUnsafe(`INSERT INTO fixture_clock.travel SELECT $1::timestamptz-pg_catalog.clock_timestamp()`, target.toISOString());
  vi.useFakeTimers({ toFake: ["Date"], now: target });
}
/** The month `offset` months from now, so every date below is in the future when the test starts. */
const monthKey = (offset: number) => { const now = new Date(); return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1)).toISOString().slice(0, 7); };

/** A new provider wins a request for this service in the community. */
async function awardTo(admin: { id: string }, managerId: string, communityId: string, tag: string, serviceKey: string, rateCard: unknown, scheduleTrade: string) {
  const provider = await db.user.create({ data: { clerkUserId: `${tag}-provider`, email: `${tag}-provider@example.invalid`, fullName: "Isolated provider", role: "provider", isVerified: true,
    providerProfile: { create: { companyName: "Fixture provider", trades: [scheduleTrade], accountStatus: "active", stripeTestAccountId: `acct_${tag}`, stripeTestPayoutStatus: "active", licenseNumber: `${tag}-L`, licenseState: "CA", insuranceProvider: "Fixture insurer", insurancePolicyNumber: `${tag}-P` } },
    providerServiceAreas: { create: { label: "Area", centerLatitude: 33.7, centerLongitude: -117.8, radiusMiles: 10, postalCodes: [] } } } });
  for (const kind of ["license", "insurance"] as const) {
    await storeProviderCredential(provider.id, kind, new Blob([`%PDF-1.7\n${kind}\n%%EOF`], { type: "application/pdf" }));
    const profile = await db.providerProfile.findUniqueOrThrow({ where: { userId: provider.id }, include: { licenseDocument: true, insuranceDocument: true } });
    const document = kind === "license" ? profile.licenseDocument! : profile.insuranceDocument!;
    await updateProviderAdministration(admin, provider.id, { [kind]: "verify", expectedUpdatedAt: profile.updatedAt.toISOString(), [`${kind}DocumentId`]: document.id, [`${kind}DocumentChecksum`]: document.checksum, [`${kind}ExpiresOn`]: "2099-12-31",
      ...(kind === "insurance" ? { insuranceCoverageCents: 100_000_000, insuranceAdditionalInsured: true } : {}) });
  }
  const requestId = await createHoaRequest(managerId, communityId, hoaRequestCreateSchema.parse({ title: tag, category: scheduleTrade, description: "Owned rate-card billing test", kind: "optional_group", publish: true, serviceTemplateKey: serviceKey,
    recurrenceLabel: null, recurrenceIntervalDays: null, totalOccurrences: 1, minHomes: null, maxHomes: null, enrollmentClosesAt: null, biddingClosesAt: new Date(Date.now() + 8 * 86_400_000).toISOString() }));
  const bid = await submitBid(provider.id, requestId, bidSubmitSchema.parse({ pricingBasis: "rate_card", validUntil: new Date(Date.now() + 86_400_000).toISOString(), rateCard }));
  // With payments on, the award asks Stripe about payouts. That is another suite's subject.
  vi.stubEnv("STRIPE_TEST_PAYMENTS", "0");
  // The HOA does not choose a provider for residents: Bundleen presents one (#146).
  await expect(awardBid(managerId, requestId, { bidId: bid.id, expectedBidVersion: bid.version })).rejects.toMatchObject({ status: 403 });
  // Nor before the papers its agreement asks for are recorded (4.1).
  await expect(awardBid(admin.id, requestId, { bidId: bid.id, expectedBidVersion: bid.version })).rejects.toThrow("Record these signed papers first: ");
  const actor = { id: admin.id, name: "Isolated admin", email: "admin@example.invalid" }, party = "Fixture signer", startsOn = "2026-01-01";
  if (!(await listSignedPapers({ communityId })).length) await recordSignedPaper(actor, { kind: "hoa_agreement", providerUserId: null, communityId, party, startsOn, endsOn: "2099-12-31" });
  await recordSignedPaper(actor, { kind: "provider_agreement", providerUserId: provider.id, communityId: null, party, startsOn, endsOn: null });
  await recordSignedPaper(actor, { kind: "hoa_promise", providerUserId: provider.id, communityId, party, startsOn, endsOn: null });
  await expect(awardBid(admin.id, requestId, { bidId: bid.id, expectedBidVersion: bid.version })).rejects.toThrow("Record these signed papers first: Workers’ compensation.");
  await recordSignedPaper(actor, { kind: "workers_comp", providerUserId: provider.id, communityId: null, party, startsOn, endsOn: "2099-12-31" });
  // Nor where nobody has checked the service's sales tax (#145).
  await db.hoaProfile.update({ where: { communityId }, data: { region: "TX" } });
  await expect(awardBid(admin.id, requestId, { bidId: bid.id, expectedBidVersion: bid.version })).rejects.toThrow("Sales tax for this service is not set up");
  await db.hoaProfile.update({ where: { communityId }, data: { region: "CA" } });
  const agreementId = await awardBid(admin.id, requestId, { bidId: bid.id, expectedBidVersion: bid.version });
  vi.unstubAllEnvs();
  return { provider: provider.id, requestId, agreementId };
}

async function award(homes: number, serviceKey: string, rateCard: unknown, scheduleTrade: string) {
  const tag = `ratecard-${randomUUID()}`;
  const admin = await db.user.create({ data: { clerkUserId: `${tag}-admin`, email: `${tag}-admin@example.invalid`, fullName: "Isolated admin", role: "admin", isVerified: true, adminAccess: { create: { email: `${tag}-admin@example.invalid`, status: "active", level: "admin" } } } });
  const manager = await db.user.create({ data: { clerkUserId: `${tag}-manager`, email: `${tag}-manager@example.invalid`, fullName: "Isolated manager", role: "hoa_staff", isVerified: true } });
  const community = await db.community.create({ data: { name: tag, type: "hoa", hoaProfile: { create: { legalName: tag, addressLine1: "1 Fixture St", locality: "Irvine", region: "CA", postalCode: "92602", totalHomes: homes, latitude: 33.7, longitude: -117.8, timezone: "America/Los_Angeles", addressVerificationStatus: "verified" } } } });
  await db.communityStaffAssignment.create({ data: { communityId: community.id, userId: manager.id, role: "hoa_manager", status: "active" } });
  const residents: string[] = [];
  for (let index = 0; index < homes; index++) {
    const user = await db.user.create({ data: { clerkUserId: `${tag}-r${index}`, email: `${tag}-r${index}@example.invalid`, fullName: `Resident ${index}`, role: "homeowner", isVerified: true, homeownerProfile: { create: { notifyEmail: false } } } });
    const unit = await db.communityUnit.create({ data: { communityId: community.id, label: `Unit ${index}` } });
    await db.communityMembership.create({ data: { communityId: community.id, userId: user.id, unitId: unit.id, status: "active" } });
    residents.push(user.id);
  }
  const won = await awardTo(admin, manager.id, community.id, tag, serviceKey, rateCard, scheduleTrade);
  return { residents, admin: admin.id, provider: won.provider, manager: manager.id, communityId: community.id, requestId: won.requestId, agreementId: won.agreementId };
}
type Fixture = Awaited<ReturnType<typeof award>>;

async function join(f: Fixture, index: number, answers: Record<string, string> = plain, inviteCode?: string) {
  await setHomeResidency(f.residents[index], f.communityId, { residency: "own" });
  const { quote, seller, termsVersion } = await getServiceEnrollment(f.residents[index], f.requestId, answers);
  return joinServiceEnrollment(f.residents[index], f.requestId, { answers, expectedTotalCents: quote.totalCents, acceptedTermsVersion: termsVersion, acceptedSeller: seller.name }, inviteCode);
}
async function saveCard(f: Fixture, index: number) {
  const user = f.residents[index];
  const { offer } = (await getServiceEnrollment(user, f.requestId)).billing!;
  const setup = await startEnrollmentBilling(user, f.requestId, { termsToken: offer!.termsToken, accepted: true });
  await confirmEnrollmentBilling(user, f.requestId, { subscriptionId: setup.subscriptionId, setupIntentId: setup.clientSecret.replace("_secret", "") });
  return setup.subscriptionId;
}
async function visits(subscriptionId: string, month: string) {
  const rows = await db.serviceVisit.findMany({ where: { recurringSubscriptionId: subscriptionId, recurringMonth: month }, include: { occurrence: true } });
  return rows.map((row) => ({ id: row.id, occurrenceId: row.occurrenceId, date: row.occurrence.recurringLocalDate!, cents: row.allocatedVisitCents, status: row.status })).sort((a, b) => a.date.localeCompare(b.date));
}
async function finish(f: Fixture, visitId: string) {
  const photo = await sharp({ create: { width: 8, height: 8, channels: 3, background: "white" } }).png().toBuffer();
  await storeVisitPhoto(f.provider, visitId, "visit_after", new Blob([new Uint8Array(photo)], { type: "image/png" }));
  const { request } = await db.serviceAgreement.findUniqueOrThrow({ where: { id: f.agreementId }, select: { request: { select: { serviceTemplateKey: true } } } });
  const pool = request.serviceTemplateKey === "pool_care";
  if (pool) await expect(updateVisitStatus(f.provider, visitId, { status: "completed", completionNote: null })).rejects.toThrow("chlorine and pH");
  await updateVisitStatus(f.provider, visitId, { status: "completed", completionNote: null, ...(pool ? { readings: { chlorinePpm: 2.3, ph: 7.4 } } : {}) });
  expect(await db.serviceVisit.findUniqueOrThrow({ where: { id: visitId }, select: { chlorineTenthsPpm: true, phTenths: true } })).toEqual(pool ? { chlorineTenthsPpm: 23, phTenths: 74 } : { chlorineTenthsPpm: null, phTenths: null });
}
async function complete(f: Fixture, visit: { id: string; occurrenceId: string; date: string }) {
  await travel(visit.date);
  const stops = await db.serviceVisit.findMany({ where: { occurrenceId: visit.occurrenceId, status: { not: "cancelled" } } });
  if (stops.some((stop) => stop.status === "unscheduled")) await saveDayPlan(f.provider, visit.occurrenceId, { publish: true, stops: stops.map((stop, index) => ({ visitId: stop.id, stopRank: index + 1, windowStart: "10:00", windowEnd: "11:00" })) });
  await finish(f, visit.id);
}

it("bills pool care by the month: counts homes with a card, holds the price, and stops at once on cancel", async () => {
  const f = await award(6, "pool_care", POOL, "pool_care");
  const [m1, m2, m3, m4] = [2, 3, 4, 5].map(monthKey);
  const anchor = `${m1}-05`;
  await join(f, 0);
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ state: "not_scheduled", offer: null });
  await expect(startEnrollmentBilling(f.residents[0], f.requestId, { termsToken: "x", accepted: true })).rejects.toThrow("has not set the first service date");

  // Only the awarded provider, at least 14 days ahead, once. The fixed-price proposal is refused.
  expect((await listServicesToSchedule(f.provider)).map((row) => row.agreementId)).toEqual([f.agreementId]);
  await expect(setFirstServiceDate(f.manager, f.agreementId, anchor)).rejects.toMatchObject({ status: 404 });
  await expect(setFirstServiceDate(f.provider, f.agreementId, addDaysToDateKey(new Date().toISOString().slice(0, 10), 5))).rejects.toMatchObject({ status: 409 });
  await expect(proposeRecurringPlan(f.manager, { id: randomUUID(), agreementId: f.agreementId, monthlyPriceCents: 9_900, billingMode: "monthly", anchorDate: anchor, cadenceDays: 7 })).rejects.toThrow("rate card");
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, anchor);
  expect(await setFirstServiceDate(f.provider, f.agreementId, anchor)).toEqual({ id: planId });
  await expect(setFirstServiceDate(f.provider, f.agreementId, addDaysToDateKey(anchor, 1))).rejects.toMatchObject({ status: 409 });
  expect(await listServicesToSchedule(f.provider)).toEqual([]);

  // Six homes join, five save a card. The sixth does not count.
  for (let index = 1; index < 6; index++) await join(f, index);
  const subs: string[] = [];
  for (let index = 0; index < 5; index++) subs.push(await saveCard(f, index));
  const waiting = (await getServiceEnrollment(f.residents[5], f.requestId)).billing!;
  expect(waiting).toMatchObject({ state: "card_needed", homesReady: 5, offer: { monthlyMaximumCents: 18_700 } });
  // The headline price counts the same homes as the bill: six joined, five have a card.
  expect(await getServiceEnrollment(f.residents[0], f.requestId)).toMatchObject({ homesJoined: 6, countsSavedCards: true, quote: { homeCount: 5, totalCents: 18_700 } });

  await travel(addDaysToDateKey(anchor, -8));
  expect(await generateRecurringMonth(planId, m1)).toEqual({ created: 0 });
  await travel(addDaysToDateKey(anchor, -7));
  expect(await generateRecurringMonth(planId, m1)).toEqual({ created: 20 });
  expect(await generateRecurringMonth(planId, m1)).toEqual({ created: 0 });
  expect(await db.recurringPlanMonth.findMany({ where: { planId } })).toMatchObject([{ month: m1, countedHomes: 5, pricedHomes: 5 }]);
  const first = await visits(subs[0], m1);
  expect(first.map((visit) => visit.date)).toEqual(["05", "12", "19", "26"].map((day) => `${m1}-${day}`));
  expect(first.map((visit) => visit.cents)).toEqual([4_250, 4_250, 4_250, 4_250]);
  // The resident's page (#126): the next visit, and the homes that joined, theirs first.
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ nextVisitDate: `${m1}-05` });
  expect((await getServiceEnrollment(f.residents[5], f.requestId)).billing).toMatchObject({ nextVisitDate: null });
  expect((await getResidentHoaHub(f.residents[0])).communities[0].requests[0]).toMatchObject({ joinedCount: 6, viewerResponse: "joined" });

  // The month is counted at five, so the home still without a card is shown the price it would be billed.
  expect((await getServiceEnrollment(f.residents[5], f.requestId)).quote).toMatchObject({ homeCount: 5, totalCents: 18_700 });

  // A sixth card changes nothing this month and lowers next month.
  subs.push(await saveCard(f, 5));
  await generateRecurringMonth(planId, m1);
  expect((await visits(subs[5], m1)).map((visit) => visit.cents)).toEqual([4_250, 4_250, 4_250, 4_250]);
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ state: "active", homesReady: 6, prices: [{ month: m1, homes: 5, totalCents: 18_700, final: true }, { month: m2, homes: 6, totalCents: 17_050, final: false }] });
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).quote).toMatchObject({ homeCount: 5, totalCents: 18_700 });

  // The database refuses to edit a counted month, a price, or a notice period.
  await expect(db.$executeRaw`UPDATE "RecurringPlanMonth" SET "pricedHomes"=9 WHERE "planId"=${planId}`).rejects.toThrow("counted month is final");
  await expect(db.$executeRaw`DELETE FROM "RecurringPlanMonth" WHERE "planId"=${planId}`).rejects.toThrow("counted month is final");
  await expect(db.serviceVisit.update({ where: { id: first[0].id }, data: { allocatedVisitCents: 1 } })).rejects.toThrow("allocation is immutable");
  await expect(db.recurringSubscription.update({ where: { id: subs[0] }, data: { stopKind: "cancel", status: "cancelled", stopEffectiveDate: anchor, stopRequestedAt: new Date(), stoppedAt: new Date() } })).rejects.toThrow();
  await expect(requestRecurringStop(f.residents[0], subs[0], "pause")).rejects.toThrow("from your community page");

  // Home 0 gets two visits, then leaves on the third route day.
  await complete(f, first[0]);
  await complete(f, first[1]);
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ nextVisitDate: first[2].date });
  await travel(first[2].date);
  await expect(requestRecurringStop(f.residents[1], subs[0], "cancel")).rejects.toMatchObject({ status: 404 });
  expect((await cancelServiceEnrollment(f.residents[0], f.requestId)).joined).toBe(false);
  expect(await db.recurringSubscription.findUniqueOrThrow({ where: { id: subs[0] } })).toMatchObject({ status: "cancelled", stopKind: "cancel", stopEffectiveDate: first[2].date });
  expect((await visits(subs[0], m1)).map((visit) => visit.status)).toEqual(["completed", "completed", "cancelled", "cancelled"]);
  expect((await visits(subs[1], m1)).map((visit) => visit.status)).not.toContain("cancelled");

  // Counted on time: five homes again, so next month stays at the smaller group's price.
  await travel(addDaysToDateKey(`${m2}-01`, -7));
  await generateRecurringMonth(planId, m2);
  expect((await visits(subs[1], m2)).reduce((sum, visit) => sum + visit.cents!, 0)).toBe(17_000);

  // The bill holds the two completed visits only, and the charge adds one fee.
  await travel(`${m2}-01`);
  const bill = await sealRecurringMonth(planId, subs[0], m1);
  expect(bill.amountCents).toBe(8_500);
  expect(await prepareRecurringCharge({ monthlyBillId: bill.id })).toMatchObject({ amountCents: 9_350, platformFeeCents: 850, providerAmountCents: 8_500 });

  // Home 0 joins again: a group of six. Counted late, month three keeps its price; month four gets the lower one with 7 days' notice.
  await join(f, 0);
  subs[0] = await saveCard(f, 0);
  const drops = () => db.notification.findMany({ where: { userId: f.residents[1], title: { startsWith: "Your price drops in" } } });
  await travel(addDaysToDateKey(`${m3}-01`, -3));
  await generateRecurringMonth(planId, m3);
  expect(await db.recurringPlanMonth.findUniqueOrThrow({ where: { planId_month: { planId, month: m3 } } })).toMatchObject({ countedHomes: 6, pricedHomes: 5 });
  expect((await visits(subs[1], m3)).reduce((sum, visit) => sum + visit.cents!, 0)).toBe(17_000);
  expect(await drops()).toHaveLength(0);
  await travel(addDaysToDateKey(`${m4}-01`, -7));
  await generateRecurringMonth(planId, m4);
  expect((await visits(subs[1], m4)).reduce((sum, visit) => sum + visit.cents!, 0)).toBe(15_500);
  expect((await drops()).map((row) => row.body)).toEqual([expect.stringContaining("from $187.00 to $170.50")]);
  // It leaves, using the plan page. The smaller group keeps the lower price: prices never rise in the pilot (#146).
  expect(await requestRecurringStop(f.residents[0], subs[0], "cancel")).toMatchObject({ status: "cancelled" });
  const m5 = monthOf(m4, 1);
  await travel(addDaysToDateKey(`${m5}-01`, -7));
  await generateRecurringMonth(planId, m5);
  expect(await db.recurringPlanMonth.findUniqueOrThrow({ where: { planId_month: { planId, month: m5 } } })).toMatchObject({ countedHomes: 5, pricedHomes: 6 });
  expect((await visits(subs[1], m5)).reduce((sum, visit) => sum + visit.cents!, 0)).toBe(15_500);
  expect(await db.notification.count({ where: { userId: f.residents[1], title: { startsWith: "Your price for" } } })).toBe(0);
});
const monthOf = (month: string, add: number) => { const [year, number] = month.split("-").map(Number); return new Date(Date.UTC(year, number - 1 + add, 1)).toISOString().slice(0, 7); };

it("keeps a visit the provider has started when the resident leaves that day", async () => {
  const f = await award(1, "pool_care", POOL, "pool_care");
  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  await join(f, 0);
  const sub = await saveCard(f, 0);
  await travel(addDaysToDateKey(`${month}-05`, -7));
  await generateRecurringMonth(planId, month);
  const [visit] = await visits(sub, month);
  await travel(visit.date);
  await saveDayPlan(f.provider, visit.occurrenceId, { publish: true, stops: [{ visitId: visit.id, stopRank: 1, windowStart: "10:00", windowEnd: "11:00" }] });
  await updateVisitStatus(f.provider, visit.id, { status: "in_progress", completionNote: null });
  await cancelServiceEnrollment(f.residents[0], f.requestId);
  expect((await visits(sub, month)).map((row) => row.status)).toEqual(["in_progress", "cancelled", "cancelled", "cancelled"]);
  await finish(f, visit.id);
  await travel(`${monthOf(month, 1)}-01`);
  expect((await sealRecurringMonth(planId, sub, month)).amountCents).toBe(4_250);
});

it("gives each gardening home its own frequency and per-visit price", async () => {
  const template = getServiceTemplate("gardener")!;
  const card = { serviceKey: "gardener", tierCents: { "3_5": 6_000, "6_9": 5_500, "10_19": 5_000, "20_plus": 4_500 },
    adjustmentCents: Object.fromEntries(pricedQuestions(template).map((question) => [question.key, Object.fromEntries(question.answers.filter((answer) => !answer.baseline).map((answer) => [answer.key, 500]))])) };
  const f = await award(3, "gardener", card, "lawn");
  const view = await getServiceEnrollment(f.residents[0], f.requestId);
  const base = view.baseAnswers;
  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  const frequencies = ["weekly", "every_2_weeks", "monthly"];
  const subs: string[] = [];
  for (const [index, frequency] of frequencies.entries()) { await join(f, index, { ...base, frequency }); subs.push(await saveCard(f, index)); }
  expect((await db.recurringSubscription.findMany({ where: { id: { in: subs } } })).map((row) => row.monthlyCapCents).sort((a, b) => a - b)).toEqual([6_000, 18_000, 30_000]);
  await travel(addDaysToDateKey(`${month}-05`, -7));
  await generateRecurringMonth(planId, month);
  const days = async (index: number, key: string) => (await visits(subs[index], key)).map((visit) => visit.date.slice(8));
  expect(await days(0, month)).toEqual(["05", "12", "19", "26"]);
  expect(await days(1, month)).toEqual(["05", "19"]);
  expect(await days(2, month)).toEqual(["05"]);
  expect((await visits(subs[1], month)).every((visit) => visit.cents === 6_000)).toBe(true);
  // An extra monthly visit is refused even by direct SQL.
  const extra = (await visits(subs[0], month))[1];
  const monthly = await db.recurringSubscription.findUniqueOrThrow({ where: { id: subs[2] } });
  await expect(db.serviceVisit.create({ data: { occurrenceId: extra.occurrenceId, unitId: monthly.unitId, billingPayerUserId: monthly.payerUserId, allocatedVisitCents: 6_000, requiresAfterPhoto: false, recurringSubscriptionId: monthly.id, recurringMonth: month } })).rejects.toThrow("frequency this home chose");
  const next = monthOf(month, 1);
  await travel(addDaysToDateKey(`${next}-01`, -7));
  await generateRecurringMonth(planId, next);
  const second = await days(2, next);
  expect(second).toHaveLength(1);
  expect(Math.ceil(Number(second[0]) / 7)).toBe(1);
});

it("puts visits, sign-ups and cards on hold while the provider's insurance has lapsed (#146)", async () => {
  const f = await award(3, "pool_care", POOL, "pool_care");
  const month = monthKey(2);
  await expect(expireInsurance(f, () => setFirstServiceDate(f.provider, f.agreementId, `${month}-05`))).rejects.toThrow("insurance is missing, expired");
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  await join(f, 0);
  const sub = await saveCard(f, 0);
  await travel(`${month}-01`);
  await generateRecurringMonth(planId, month);
  await join(f, 1);
  await expect(expireInsurance(f, () => join(f, 2))).rejects.toThrow("on hold");
  await expect(expireInsurance(f, () => saveCard(f, 1))).rejects.toThrow("on hold");
  const [first, second] = await visits(sub, month);
  await travel(first.date);
  const plan = (visit: typeof first) => saveDayPlan(f.provider, visit.occurrenceId, { publish: true, stops: [{ visitId: visit.id, stopRank: 1, windowStart: "10:00", windowEnd: "11:00" }] });
  await expect(expireInsurance(f, () => plan(first))).rejects.toThrow("insurance is missing, expired");
  await plan(first);
  await plan(second);
  await expect(expireInsurance(f, () => updateVisitStatus(f.provider, first.id, { status: "in_progress", completionNote: null }))).rejects.toThrow("insurance is missing, expired");
  await updateVisitStatus(f.provider, first.id, { status: "in_progress", completionNote: null });
  // Work under way can still be finished, and a visit can still be called off.
  await expireInsurance(f, () => finish(f, first.id));
  await expireInsurance(f, () => updateVisitStatus(f.provider, second.id, { status: "blocked", completionNote: "No insurance today" }));
  expect((await visits(sub, month)).slice(0, 2).map((visit) => visit.status)).toEqual(["completed", "blocked"]);
});

it("keeps signed papers as permanent records, and holds visits when workers' compensation ends (#146)", async () => {
  const f = await award(1, "pool_care", POOL, "pool_care");
  const actor = { id: f.admin, name: "Isolated admin", email: "admin@example.invalid" };
  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  await join(f, 0);
  const sub = await saveCard(f, 0);
  await travel(`${month}-01`);
  await generateRecurringMonth(planId, month);
  const [visit] = await visits(sub, month);
  const plan = () => saveDayPlan(f.provider, visit.occurrenceId, { publish: true, stops: [{ visitId: visit.id, stopRank: 1, windowStart: "10:00", windowEnd: "11:00" }] });

  const [policy] = await db.signedPaper.findMany({ where: { providerUserId: f.provider, kind: "workers_comp" } });
  // Nobody edits or deletes a record, in the app or in the database.
  await expect(db.signedPaper.update({ where: { id: policy.id }, data: { endsOn: new Date("2100-01-01") } })).rejects.toThrow();
  await expect(db.signedPaper.delete({ where: { id: policy.id } })).rejects.toThrow("permanent record");
  await expect(recordSignedPaper({ ...actor, id: f.manager }, { kind: "w9", providerUserId: f.provider, communityId: null, party: "X", startsOn: "2026-01-01", endsOn: null })).rejects.toThrow();
  await withdrawSignedPaper(actor, policy.id);
  await expect(withdrawSignedPaper(actor, policy.id)).rejects.toThrow("already removed");

  const yesterday = new Date(`${month}-01T00:00:00Z`); yesterday.setUTCDate(0);
  const old = await recordSignedPaper(actor, { kind: "workers_comp", providerUserId: f.provider, communityId: null, party: "Old insurer", startsOn: "2026-01-01", endsOn: yesterday.toISOString().slice(0, 10) });
  await expect(plan()).rejects.toThrow("workers’ compensation has ended");
  await sweepSignedPapers();
  await sweepSignedPapers();
  expect(await db.notification.findMany({ where: { userId: f.provider, dedupeKey: { startsWith: `signed-paper:${old}` } }, select: { title: true } })).toEqual([{ title: "Your workers’ compensation has ended" }]);
  await recordSignedPaper(actor, { kind: "workers_comp", providerUserId: f.provider, communityId: null, party: "New insurer", startsOn: `${month}-01`, endsOn: "2099-12-31" });
  await plan();
});
async function expireInsurance<T>(f: Fixture, run: () => Promise<T>): Promise<T> {
  const where = { userId: f.provider };
  const { insuranceExpiresAt } = await db.providerProfile.findUniqueOrThrow({ where, select: { insuranceExpiresAt: true } });
  await db.providerProfile.update({ where, data: { insuranceExpiresAt: new Date("2000-01-01") } });
  try { return await run(); } finally { await db.providerProfile.update({ where, data: { insuranceExpiresAt } }); }
}

it("lets the provider end with 30 days' notice, taking no new homes meanwhile", async () => {
  const f = await award(2, "pool_care", POOL, "pool_care");
  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  await join(f, 0);
  const sub = await saveCard(f, 0);
  await endRecurringPlan(f.provider, planId);
  await expect(join(f, 1)).rejects.toThrow("ending this service");
  const plan = await db.recurringPlan.findUniqueOrThrow({ where: { id: planId } });
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ state: "ending", endDate: plan.endEffectiveDate });
  await travel(plan.endEffectiveDate!);
  // The lifecycle takes 25 plans a run, oldest first; other fixtures may be ahead.
  for (let run = 0; run < 8 && (await db.recurringPlan.findUniqueOrThrow({ where: { id: planId } })).status !== "ended"; run++) await runRecurringPlanLifecycle();
  expect(await db.recurringSubscription.findUniqueOrThrow({ where: { id: sub } })).toMatchObject({ status: "cancelled" });
  expect(await db.serviceTemplateEnrollment.count({ where: { agreementId: f.agreementId, status: "active" } })).toBe(0);
});

it("ends everything when the resident moves out, so the next occupant owes nothing and signs up separately", async () => {
  const f = await award(1, "pool_care", POOL, "pool_care");
  const [leaving] = f.residents;
  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  const { quote, seller, termsVersion } = await getServiceEnrollment(leaving, f.requestId, plain);
  await expect(joinServiceEnrollment(leaving, f.requestId, { answers: plain, expectedTotalCents: quote.totalCents, acceptedTermsVersion: termsVersion, acceptedSeller: seller.name })).rejects.toThrow("own or rent");
  await expect(setHomeResidency(leaving, f.communityId, { residency: "rent", confirmation: "older wording" })).rejects.toMatchObject({ status: 409 });
  await setHomeResidency(leaving, f.communityId, { residency: "rent", confirmation: RENTER_CONFIRMATION });
  await join(f, 0); // answers again, as an owner
  const sub = await saveCard(f, 0);
  await travel(addDaysToDateKey(`${month}-05`, -7));
  await generateRecurringMonth(planId, month);
  const { unitId } = await db.serviceTemplateEnrollment.findFirstOrThrow({ where: { payerUserId: leaving } });
  await db.communityUnit.update({ where: { id: unitId }, data: { accessNotes: "gate code", occupancyStatus: "occupied" } });

  await moveOutOfHome(leaving, f.communityId);
  expect(await db.recurringSubscription.findUniqueOrThrow({ where: { id: sub } })).toMatchObject({ status: "cancelled", stopKind: "cancel" });
  expect((await visits(sub, month)).every((visit) => visit.status === "cancelled")).toBe(true);
  expect(await db.communityUnit.findUniqueOrThrow({ where: { id: unitId } })).toMatchObject({ accessNotes: null, occupancyStatus: "vacant" });
  const answers = await db.homeResidency.findMany({ where: { unitId }, orderBy: { answeredAt: "asc" } });
  expect(answers).toMatchObject([{ residency: "rent", renterConfirmation: RENTER_CONFIRMATION }, { residency: "own", renterConfirmation: null }]);
  expect(answers.every((row) => row.endedAt)).toBe(true);
  await expect(db.homeResidency.update({ where: { id: answers[0].id }, data: { residency: "own" } })).rejects.toThrow(/only be ended/);
  await expect(moveOutOfHome(leaving, f.communityId)).rejects.toMatchObject({ status: 403 });

  const next = await db.user.create({ data: { clerkUserId: `next-${unitId}`, email: `next-${unitId}@example.invalid`, fullName: "Next occupant", role: "homeowner", isVerified: true, homeownerProfile: { create: { notifyEmail: false } } } });
  await db.communityMembership.create({ data: { communityId: f.communityId, userId: next.id, unitId, status: "active" } });
  expect(await getServiceEnrollment(next.id, f.requestId)).toMatchObject({ joined: false, billing: null });
  const { communities: [home] } = await getResidentHoaHub(next.id);
  expect(home).toMatchObject({ residency: null, myVisits: [] });
  await expect(join({ ...f, residents: [next.id] }, 0)).resolves.toMatchObject({ joined: true, joinedByYou: true });
});

/** One completed visit, then the resident leaves. The card is declined at month end. */
async function declinedBill(beforeCharge?: (f: Fixture, visitId: string) => Promise<unknown>) {
  const f = await award(1, "pool_care", POOL, "pool_care");
  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  await join(f, 0);
  const sub = await saveCard(f, 0);
  await travel(addDaysToDateKey(`${month}-05`, -7));
  await generateRecurringMonth(planId, month);
  const [visit, next] = await visits(sub, month);
  await complete(f, visit);
  await beforeCharge?.(f, visit.id);
  await travel(next.date);
  await cancelServiceEnrollment(f.residents[0], f.requestId);
  const monthEnd = `${monthOf(month, 1)}-01`;
  await travel(addDaysToDateKey(monthEnd, 4));
  const bill = await sealRecurringMonth(planId, sub, month);
  const charge = await chargeRecurringSource({ monthlyBillId: bill.id });
  expect(charge).toMatchObject({ status: "failed", amountCents: 4_675, providerAmountCents: 4_250, stripeChargeId: null });
  return { ...f, planId, monthEnd, chargeId: charge.id, transfers: () => money.transfers.filter((transfer) => transfer.transfer_group === `recurring_${charge.id}`) };
}
const work = async () => { for (let run = 0; run < 3; run++) await runRecurringFinancialWorker(); };

it("pays the provider only after the resident pays, and tells the provider the payment failed", async () => {
  const f = await declinedBill();
  money.balance = 100_000;
  await travel(addDaysToDateKey(f.monthEnd, 50));
  await work();
  expect(f.transfers()).toHaveLength(0);
  expect(await db.recurringCharge.findUniqueOrThrow({ where: { id: f.chargeId } })).toMatchObject({ providerAdvancedAt: null });
  expect(await db.notification.count({ where: { userId: f.provider, title: "A resident’s payment did not go through" } })).toBe(1);
});

it("pays the provider from day 40 when that promise is switched on, and never twice", async () => {
  const f = await declinedBill();
  vi.stubEnv("PROVIDER_PAY_GUARANTEE", "1");
  money.balance = 100_000;
  await travel(addDaysToDateKey(f.monthEnd, 39));
  await work();
  expect(f.transfers()).toHaveLength(0);
  await expect(db.recurringCharge.update({ where: { id: f.chargeId }, data: { transferAttemptedAt: new Date(), providerAdvancedAt: new Date(), transferAmountCents: 4_250, transferBaseProviderDebitCents: 0 } })).rejects.toThrow("advance is not due");
  await expect(db.recurringCharge.update({ where: { id: f.chargeId }, data: { providerAdvancedAt: new Date() } })).rejects.toThrow("recorded once, with its transfer");

  // Too little money in the Stripe balance: nothing moves and an admin is told once.
  money.balance = 4_249;
  await travel(addDaysToDateKey(f.monthEnd, 40));
  await work();
  expect(f.transfers()).toHaveLength(0);
  const told = (title: string) => db.notification.findMany({ where: { userId: f.admin, title, dedupeKey: { contains: f.chargeId } } });
  expect(await told("Add funds to pay a provider")).toHaveLength(1);

  money.balance = 100_000;
  await travel(addDaysToDateKey(f.monthEnd, 41));
  await work();
  expect(f.transfers()).toMatchObject([{ amount: 4_250, source_transaction: null }]);
  expect((await told("Bundleen paid a provider for an unpaid bill"))[0].body).toContain("still owes $46.75");
  expect(await db.recurringCharge.findUniqueOrThrow({ where: { id: f.chargeId } })).toMatchObject({ status: "failed", paidAt: null, transferAmountCents: 4_250 });
  expect((await getRecurringPaymentHistory(f.provider, f.planId))[0]).toMatchObject({ providerAdvanced: true });
  expect((await getRecurringPaymentHistory(f.residents[0], f.planId))[0]).toMatchObject({ providerAdvanced: false, canRecover: true });

  // Monthly bills count in the provider's earnings, and an advanced share is not still owed (#146).
  expect(await getProviderTestPaymentTotals(f.provider)).toMatchObject({ transferredCents: 4_250, uncollectedCents: 0, chargedCents: 0, awaitingTransferCents: 0 });

  // The resident pays later with another card. The declined charge does not block it.
  const intent = money.intents.get(`pi_${f.chargeId}`)!;
  const { paymentMethodId } = await db.recurringCharge.findUniqueOrThrow({ where: { id: f.chargeId } });
  money.intents.set(`pi_${f.chargeId}`, { ...intent, status: "succeeded", payment_method: paymentMethodId, latest_charge: "ch_paid_later" + f.chargeId });
  await getRecurringRecovery(f.residents[0], f.chargeId);
  const paid = await db.recurringCharge.findUniqueOrThrow({ where: { id: f.chargeId } });
  expect(paid).toMatchObject({ status: "succeeded", stripeChargeId: "ch_paid_later" + f.chargeId });
  expect(paid.paidAt).not.toBeNull();
  await travel(addDaysToDateKey(f.monthEnd, 45));
  await work();
  expect(f.transfers()).toHaveLength(1);
});

const report = (f: Fixture, visitId: string, complaint = "Dirty pool") => reportServiceQuality(f.residents[0], visitId, { complaint, description: "Synthetic pool visit left leaves on the floor." });

it("holds the bill while a problem is open, and charges only for visits done right or fixed in 48 hours (#132)", async () => {
  const f = await award(1, "pool_care", POOL, "pool_care");
  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  await join(f, 0);
  const sub = await saveCard(f, 0);
  await travel(addDaysToDateKey(`${month}-05`, -7));
  await generateRecurringMonth(planId, month);
  const [fixed, unfixed, late, ...rest] = await visits(sub, month);
  const claimOf = (visitId: string) => db.serviceQualityClaim.findUniqueOrThrow({ where: { visitId } });

  // Fixed in time: the provider books the return visit and does it the next day.
  await complete(f, fixed);
  await expect(report(f, fixed.id, "Broken pump")).rejects.toThrow("Choose what went wrong from the list");
  const first = await report(f, fixed.id);
  expect((await visitProblems(f.residents[0], [fixed.id])).get(fixed.id)).toMatchObject({ report: { complaint: "Dirty pool", state: "reported", open: true }, notChargedIfUnfixed: true });
  const nextDay = addDaysToDateKey(fixed.date, 1);
  await expect(scheduleProviderFix(f.residents[0], first.id, nextDay)).rejects.toMatchObject({ status: 404 });
  await expect(scheduleProviderFix(f.provider, first.id, addDaysToDateKey(fixed.date, 3))).rejects.toMatchObject({ status: 409 });
  const { redoVisitId } = await scheduleProviderFix(f.provider, first.id, nextDay);
  expect(await scheduleProviderFix(f.provider, first.id, nextDay)).toMatchObject({ redoVisitId });
  await travel(nextDay);
  await finish(f, redoVisitId!);
  await reconcileQualityResolutions();
  expect((await claimOf(fixed.id)).resolution).toBe("redo_complete");

  // Nobody comes back: still open at 47 hours, not charged after 48.
  await complete(f, unfixed);
  const second = await report(f, unfixed.id, "Cloudy water");
  await travel(addDaysToDateKey(unfixed.date, 1));
  await reconcileQualityResolutions();
  expect((await claimOf(unfixed.id)).resolution).toBe("reported");
  await expect(db.serviceQualityClaim.update({ where: { id: second.id }, data: { resolution: "not_charged", resolvedAt: new Date(), resolutionRequestedAt: new Date(), resolutionRequestedBy: "system" } })).rejects.toThrow("still has time");
  await travel(addDaysToDateKey(unfixed.date, 3));
  await reconcileQualityResolutions();
  expect((await claimOf(unfixed.id)).resolution).toBe("not_charged");
  await expect(scheduleProviderFix(f.provider, second.id, addDaysToDateKey(unfixed.date, 3))).rejects.toMatchObject({ status: 409 });

  // Booked but never done: the return visit closes and the visit is free.
  await complete(f, late);
  const third = await report(f, late.id);
  const booked = await scheduleProviderFix(f.provider, third.id, addDaysToDateKey(late.date, 1));
  await travel(addDaysToDateKey(late.date, 3));
  await reconcileQualityResolutions();
  expect((await claimOf(late.id)).resolution).toBe("not_charged");
  expect(await db.serviceVisit.findUniqueOrThrow({ where: { id: booked.redoVisitId! } })).toMatchObject({ status: "cancelled", allocatedVisitCents: 0 });

  // The last visit has an open report, so the month's bill waits. Support then decides it is not covered.
  for (const visit of rest) await complete(f, visit);
  const last = rest.at(-1)!;
  const fourth = await report(f, last.id);
  if (last.date.slice(0, 7) === month) await travel(`${monthOf(month, 1)}-01`);
  await expect(sealRecurringMonth(planId, sub, month)).rejects.toThrow("still open");
  await requestQualityResolution(f.admin, fourth.id, { action: "decline", note: "Leaves fell in after a storm." });
  const bill = await sealRecurringMonth(planId, sub, month);
  const paidFor = [fixed, ...rest];
  expect(bill.amountCents).toBe(paidFor.reduce((sum, visit) => sum + visit.cents!, 0));
  const lines = await db.recurringBillLine.findMany({ where: { billId: bill.id } });
  expect(lines.filter((line) => line.amountCents === 0).map((line) => line.visitId).sort()).toEqual([unfixed.id, late.id].sort());

  const notes = await db.notification.findMany({ where: { userId: f.residents[0], dedupeKey: { startsWith: "quality:" } }, select: { title: true } });
  expect(notes.map((note) => note.title).sort()).toEqual([...Array(4).fill("Visit problem reported"), ...Array(2).fill("The provider is coming back to fix your visit"), ...Array(2).fill("You are not charged for the visit you reported"), "Service quality resolution completed", "We reviewed your visit problem"].sort());
  expect(await db.outboxEvent.count({ where: { dedupeKey: { in: [first.id, second.id, third.id, fourth.id].map((id) => `email:quality:${id}:provider`) } } })).toBe(4);
});

it("leaves a visit off the bill when support chooses no charge (#132)", async () => {
  const f = await award(1, "pool_care", POOL, "pool_care");
  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  await join(f, 0);
  const sub = await saveCard(f, 0);
  await travel(addDaysToDateKey(`${month}-05`, -7));
  await generateRecurringMonth(planId, month);
  const [visit] = await visits(sub, month);
  await complete(f, visit);
  const { id } = await report(f, visit.id);
  await requestQualityResolution(f.admin, id, { action: "request_refund", note: "The provider agreed not to return." });
  expect(await reconcileQualityResolution(id)).toEqual({ resolution: "not_charged", executed: true });
  expect((await visitProblems(f.residents[0], [visit.id])).get(visit.id)).toMatchObject({ report: { state: "not_charged", open: false } });
});

it("bills the replacement card from then on, only when the resident agreed", async () => {
  for (const useForLater of [true, false]) {
    const f = await award(1, "pool_care", POOL, "pool_care");
    const [resident] = f.residents;
    const [m1, m2, m3] = [2, 3, 4].map(monthKey);
    const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${m1}-05`);
    await join(f, 0);
    const sub = await saveCard(f, 0);
    const original = await db.recurringSubscription.findUniqueOrThrow({ where: { id: sub } });
    await travel(addDaysToDateKey(`${m1}-05`, -7));
    await generateRecurringMonth(planId, m1);
    for (const visit of await visits(sub, m1)) await complete(f, visit);
    await generateRecurringMonth(planId, m2);
    for (const visit of await visits(sub, m2)) await complete(f, visit);
    await travel(addDaysToDateKey(`${m2}-01`, 4));
    const charge = await chargeRecurringSource({ monthlyBillId: (await sealRecurringMonth(planId, sub, m1)).id });
    expect(charge).toMatchObject({ status: "failed", paymentMethodId: original.paymentMethodId });

    const card = { paymentMethodId: `pm_new_${charge.id}`, setupIntentId: `seti_new_${charge.id}` };
    const termsToken = "a".repeat(64);
    const swap = () => db.recurringSubscription.update({ where: { id: sub }, data: card });
    await expect(swap()).rejects.toThrow("card identity is immutable");
    await db.recurringRecoverySetup.create({ data: { chargeId: charge.id, sequence: 1, payerUserId: resident, customerId: charge.customerId, termsToken } });
    await db.recurringRecoverySetup.updateMany({ where: { chargeId: charge.id }, data: { setupIntentId: card.setupIntentId } });
    await db.recurringChargeRecovery.create({ data: { chargeId: charge.id, sequence: 1, payerUserId: resident, ...card, termsToken, useForLater } });
    // Not before it has actually paid the bill.
    await expect(swap()).rejects.toThrow("card identity is immutable");
    money.intents.set(`pi_${charge.id}`, { ...money.intents.get(`pi_${charge.id}`)!, status: "succeeded", payment_method: card.paymentMethodId, latest_charge: `ch_${charge.id}` });
    await getRecurringRecovery(resident, charge.id);
    if (!useForLater) await expect(swap()).rejects.toThrow("card identity is immutable");

    await travel(addDaysToDateKey(`${m3}-01`, 4));
    const next = await prepareRecurringCharge({ monthlyBillId: (await sealRecurringMonth(planId, sub, m2)).id });
    expect(next.paymentMethodId).toBe(useForLater ? card.paymentMethodId : original.paymentMethodId);
    expect(await db.recurringSubscription.findUniqueOrThrow({ where: { id: sub } })).toMatchObject({ paymentMethodId: next.paymentMethodId, cardVerifiedAt: original.cardVerifiedAt, acceptedAt: original.acceptedAt });
    await travel(null);
  }
});

it("lets overlapping daily jobs finish without blocking each other", async () => {
  for (let run = 0; run < 6; run++) {
    const results = await Promise.all([1, 2, 3].map(() => runRecurringPlanLifecycle()));
    expect(results.map((result) => result.failed)).toEqual([0, 0, 0]);
  }
});

/** Two homes. Home 0 had its first month served; its card is declined on `failedOn`. */
async function failedMonth() {
  const f = await award(2, "pool_care", POOL, "pool_care");
  const [m1, m2, m3] = [2, 3, 4].map(monthKey);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${m1}-05`);
  const subs: string[] = [];
  for (const index of [0, 1]) { await join(f, index); subs.push(await saveCard(f, index)); }
  await travel(addDaysToDateKey(`${m1}-05`, -7));
  await generateRecurringMonth(planId, m1);
  for (const visit of await visits(subs[0], m1)) await complete(f, visit);
  await generateRecurringMonth(planId, m2);
  const failedOn = `${m2}-04`;
  await travel(failedOn);
  const charge = await chargeRecurringSource({ monthlyBillId: (await sealRecurringMonth(planId, subs[0], m1)).id });
  expect(charge).toMatchObject({ status: "failed", autoRetries: 0 });
  expect(charge.firstFailedAt?.toISOString().slice(0, 10)).toBe(failedOn);
  const tries = () => money.confirms.filter((key) => key.includes(charge.id) && key.startsWith("recurring_retry_"));
  const told = (userId: string) => db.notification.findMany({ where: { userId, dedupeKey: { startsWith: "payment-" } }, orderBy: { createdAt: "asc" } });
  return { ...f, planId, subs, m2, m3, failedOn, chargeId: charge.id, tries, told, day: (add: number) => addDaysToDateKey(failedOn, add) };
}

it("tries a failed payment again after 3 and 7 days, then pauses the home until it is paid", async () => {
  const f = await failedMonth();
  const charge = () => db.recurringCharge.findUniqueOrThrow({ where: { id: f.chargeId } });
  const sub = () => db.recurringSubscription.findUniqueOrThrow({ where: { id: f.subs[0] } });
  await travel(f.day(2));
  await work();
  expect(f.tries()).toEqual([]);
  await expect(db.recurringCharge.update({ where: { id: f.chargeId }, data: { autoRetries: 1 } })).rejects.toThrow("retry is not due");
  await expect(db.recurringSubscription.update({ where: { id: f.subs[0] }, data: { paymentPausedAt: new Date() } })).rejects.toThrow("does not match the unpaid bills");
  await travel(f.day(3));
  await work();
  await work();
  expect(f.tries()).toEqual([`recurring_retry_${f.chargeId}_1`]);
  await travel(f.day(6));
  await work();
  expect(f.tries()).toHaveLength(1);
  expect((await sub()).paymentPausedAt).toBeNull();

  await travel(f.day(7));
  await work();
  expect(f.tries()).toHaveLength(2);
  expect(await charge()).toMatchObject({ status: "failed", autoRetries: 2 });
  expect((await sub()).paymentPausedAt).not.toBeNull();
  // Only visits from today on are held, and only this home's.
  const held = (await db.serviceVisit.findMany({ where: { recurringSubscriptionId: f.subs[0], paymentHeld: true }, include: { occurrence: true } })).map((visit) => visit.occurrence.recurringLocalDate!).sort();
  expect(held.length).toBeGreaterThan(0);
  expect(held.every((date) => date >= f.day(7))).toBe(true);
  expect((await visits(f.subs[1], f.m2)).map((visit) => visit.status)).not.toContain("cancelled");
  expect((await f.told(f.residents[0])).map((row) => row.title)).toEqual(["Your visits are paused"]);
  const [provider] = await f.told(f.provider);
  expect(provider.title).toBe("Do not visit this home for now");
  expect(provider.body).not.toMatch(/unpaid|\bbill\b|\bcard\b/i);
  expect((await f.told(f.admin)).map((row) => row.linkPath)).toEqual(["/app/admin/failed-payments"]);
  expect((await listFailedPayments()).find((row) => row.id === f.chargeId)).toMatchObject({ amountCents: 18_700, retries: 2, visitsPaused: true, providerPaid: false });
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ homesReady: 1, paymentPlanId: f.planId });
  expect((await getServiceEnrollment(f.residents[1], f.requestId)).billing).toMatchObject({ homesReady: 1, paymentPlanId: null });

  // Neither the app nor a direct update brings it back unpaid. Next month counts one home.
  expect(await applyPaymentPause(f.subs[0])).toBeNull();
  await expect(db.recurringSubscription.update({ where: { id: f.subs[0] }, data: { paymentPausedAt: null } })).rejects.toThrow("does not match the unpaid bills");
  await expect(db.serviceVisit.updateMany({ where: { recurringSubscriptionId: f.subs[0], paymentHeld: true }, data: { status: "unscheduled", paymentHeld: false } })).rejects.toThrow("returns only after payment");
  await travel(addDaysToDateKey(`${f.m3}-01`, -7));
  await generateRecurringMonth(f.planId, f.m3);
  expect(await db.recurringPlanMonth.findUniqueOrThrow({ where: { planId_month: { planId: f.planId, month: f.m3 } } })).toMatchObject({ countedHomes: 1 });
  expect(await visits(f.subs[0], f.m3)).toEqual([]);

  // It pays with another card two days into the month: visits return two days later, never sooner.
  const paidOn = `${f.m3}-02`;
  await travel(paidOn);
  const { paymentMethodId } = await charge();
  money.intents.set(`pi_${f.chargeId}`, { ...money.intents.get(`pi_${f.chargeId}`)!, status: "succeeded", payment_method: paymentMethodId, latest_charge: `ch_${f.chargeId}` });
  await getRecurringRecovery(f.residents[0], f.chargeId);
  expect(await applyPaymentPause(f.subs[0])).toBe("resumed");
  expect(await applyPaymentPause(f.subs[0])).toBeNull();
  expect(await sub()).toMatchObject({ paymentPausedAt: null, visitsResumeOn: addDaysToDateKey(paidOn, 2) });
  await generateRecurringMonth(f.planId, f.m3);
  const back = await visits(f.subs[0], f.m3);
  expect(back.length).toBeGreaterThan(0);
  expect(back.every((visit) => visit.status === "unscheduled" && visit.date >= addDaysToDateKey(paidOn, 2))).toBe(true);
  expect((await visits(f.subs[0], f.m2)).filter((visit) => visit.date >= f.day(7)).every((visit) => visit.status === "cancelled")).toBe(true);
  expect((await f.told(f.provider)).map((row) => row.title)).toEqual(["Do not visit this home for now", "Visits to a home start again"]);
  expect((await listFailedPayments()).find((row) => row.id === f.chargeId)).toBeUndefined();
});

it("returns held visits when the bill is paid in the same month, and never pauses after a retry that works", async () => {
  const f = await failedMonth();
  await travel(f.day(7));
  await work();
  // The job did not run on day 3. Three runs on day 7 still try the card once; the last try is a day later.
  expect(f.tries()).toHaveLength(1);
  await expect(db.recurringCharge.update({ where: { id: f.chargeId }, data: { autoRetries: 2 } })).rejects.toThrow("retry is not due");
  expect((await db.recurringSubscription.findUniqueOrThrow({ where: { id: f.subs[0] } })).paymentPausedAt).toBeNull();
  await travel(f.day(8));
  await work();
  expect(f.tries()).toHaveLength(2);
  const held = () => db.serviceVisit.findMany({ where: { recurringSubscriptionId: f.subs[0], paymentHeld: true }, include: { occurrence: true } });
  const before = await held();
  expect(before.length).toBeGreaterThan(0);
  await travel(f.day(9));
  money.intents.set(`pi_${f.chargeId}`, { ...money.intents.get(`pi_${f.chargeId}`)!, status: "succeeded", payment_method: (await db.recurringCharge.findUniqueOrThrow({ where: { id: f.chargeId } })).paymentMethodId, latest_charge: `ch_${f.chargeId}` });
  await work();
  const soon = f.day(11);
  expect((await held()).every((visit) => visit.occurrence.recurringLocalDate! < soon)).toBe(true);
  const returned = await db.serviceVisit.findMany({ where: { id: { in: before.filter((visit) => visit.occurrence.recurringLocalDate! >= soon).map((visit) => visit.id) } } });
  expect(returned.length).toBeGreaterThan(0);
  expect(returned.every((visit) => visit.status === "unscheduled")).toBe(true);

  const g = await failedMonth();
  money.accept.add(`pi_${g.chargeId}`);
  await travel(g.day(3));
  await work();
  expect(await db.recurringCharge.findUniqueOrThrow({ where: { id: g.chargeId } })).toMatchObject({ status: "succeeded", autoRetries: 1 });
  await travel(g.day(8));
  await work();
  expect(g.tries()).toHaveLength(1);
  expect((await db.recurringSubscription.findUniqueOrThrow({ where: { id: g.subs[0] } })).paymentPausedAt).toBeNull();
});

/** The resident pays the failed bill with a card that works. */
async function pay(userId: string, chargeId: string) {
  const { paymentMethodId } = await db.recurringCharge.findUniqueOrThrow({ where: { id: chargeId } });
  money.intents.set(`pi_${chargeId}`, { ...money.intents.get(`pi_${chargeId}`)!, status: "succeeded", payment_method: paymentMethodId, latest_charge: `ch_${chargeId}` });
  await getRecurringRecovery(userId, chargeId);
  await resumeAfterPayment(chargeId);
}

it("keeps a home with an unpaid bill from leaving and joining again to restart visits", async () => {
  const f = await failedMonth();
  const [resident] = f.residents;
  await travel(f.day(1));
  await cancelServiceEnrollment(resident, f.requestId);
  await expect(join(f, 0)).rejects.toThrow("unpaid bill for this service");
  await pay(resident, f.chargeId);
  await expect(join(f, 0)).resolves.toMatchObject({ joined: true });
  await expect(saveCard(f, 0)).resolves.toBeTruthy();
});

it("follows the bill when the home joined again before it failed", async () => {
  for (const cardSaved of [true, false]) {
    const f = await award(2, "pool_care", POOL, "pool_care");
    const [resident] = f.residents;
    const [m1, m2] = [2, 3].map(monthKey);
    const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${m1}-05`);
    await join(f, 0);
    const old = await saveCard(f, 0);
    await travel(addDaysToDateKey(`${m1}-05`, -7));
    await generateRecurringMonth(planId, m1);
    const [first, second] = await visits(old, m1);
    await complete(f, first);
    await travel(second.date);
    await cancelServiceEnrollment(resident, f.requestId);
    await join(f, 0);
    const sub = cardSaved ? await saveCard(f, 0) : null;
    if (sub) { await travel(addDaysToDateKey(`${m2}-01`, -7)); await generateRecurringMonth(planId, m2); }
    await travel(`${m2}-04`);
    const charge = await chargeRecurringSource({ monthlyBillId: (await sealRecurringMonth(planId, old, m1)).id });
    expect(charge.status).toBe("failed");
    if (!sub) {
      // Joined without a card: the bill comes first, in the app and in the database.
      expect((await getServiceEnrollment(resident, f.requestId)).billing).toMatchObject({ state: "card_needed", offer: null, paymentPlanId: planId });
      await expect(startEnrollmentBilling(resident, f.requestId, { termsToken: "x", accepted: true })).rejects.toThrow("unpaid bill for this service");
      const enrollment = await db.serviceTemplateEnrollment.findFirstOrThrow({ where: { payerUserId: resident, status: "active" } });
      let startDate = `${m1}-05`;
      while (startDate < `${m2}-08`) startDate = addDaysToDateKey(startDate, 7);
      const row = await db.recurringSubscription.findUniqueOrThrow({ where: { id: old } });
      await expect(db.recurringSubscription.create({ data: { ...row, id: randomUUID(), enrollmentId: enrollment.id, startDate, customerId: null, paymentMethodId: null, setupIntentId: null, cardVerifiedAt: null, stopKind: null, stopEffectiveDate: null, stopRequestedAt: null, stoppedAt: null, status: "pending" } })).rejects.toThrow("must be paid before joining again");
      await pay(resident, charge.id);
      await expect(saveCard(f, 0)).resolves.toBeTruthy();
    } else {
      for (const day of [3, 7]) { await travel(addDaysToDateKey(`${m2}-04`, day)); await work(); }
      expect((await db.recurringSubscription.findUniqueOrThrow({ where: { id: sub } })).paymentPausedAt).not.toBeNull();
      expect((await listFailedPayments()).find((row) => row.id === charge.id)).toMatchObject({ visitsPaused: true });
      await pay(resident, charge.id);
      expect((await db.recurringSubscription.findUniqueOrThrow({ where: { id: sub } })).paymentPausedAt).toBeNull();
    }
    await travel(null);
  }
});

it("emails residents and the provider at each step, once", async () => {
  const f = await award(2, "pool_care", POOL, "pool_care");
  const [first, second] = f.residents;
  const sent = async (userId: string) => (await db.notification.findMany({ where: { userId, dedupeKey: { startsWith: "service:" } }, orderBy: { createdAt: "asc" } })).map((row) => ({ title: row.title, body: row.body }));
  const titles = async (userId: string) => (await sent(userId)).map((row) => row.title);
  const month = monthKey(2), anchor = `${month}-05`;

  await join(f, 0);
  const [joined] = await sent(first);
  expect(joined.title).toBe("You joined Weekly pool care");
  for (const text of ["3–5 homes: $187.00", "20+ homes: $126.50", "including Bundleen’s fee", "Joining costs nothing"]) expect(joined.body).toContain(text);
  expect(await titles(f.provider)).toEqual(["A home joined Weekly pool care"]);

  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, anchor);
  expect((await titles(first))[1]).toMatch(/^Weekly pool care starts /);
  // A home that joins after the first day is set reaches the provider once its card is saved.
  await join(f, 1);
  expect(await titles(f.provider)).toHaveLength(1);
  await saveCard(f, 0);
  expect((await titles(first))[2]).toMatch(/^Your Weekly pool care visits start /);
  expect(await titles(f.provider)).toEqual(["A home joined Weekly pool care", "A home joined Weekly pool care"]);

  // Leaving without a card never mentions billing; leaving with one confirms that it stopped.
  await cancelServiceEnrollment(second, f.requestId);
  expect((await sent(second)).at(-1)).toMatchObject({ title: "Your Weekly pool care sign-up has ended", body: expect.stringContaining("nothing to pay") });
  expect(await titles(f.provider)).toHaveLength(2);
  await cancelServiceEnrollment(first, f.requestId);
  expect((await sent(first)).at(-1)!.body).toContain("has stopped");
  expect((await sent(f.provider)).at(-1)).toMatchObject({ title: "A home left Weekly pool care", body: expect.stringContaining("do not visit") });

  const before = [await titles(first), await titles(second), await titles(f.provider)];
  await sweepServiceNotices();
  await sweepServiceNotices();
  expect([await titles(first), await titles(second), await titles(f.provider)]).toEqual(before);

  await join(f, 1);
  await endRecurringPlan(f.provider, planId);
  expect((await titles(second)).at(-1)).toMatch(/^Weekly pool care is ending at /);
});

it("reminds a resident once a year of the service, the price and how to cancel, and of changed terms (#146)", async () => {
  const f = await award(1, "pool_care", POOL, "pool_care");
  await join(f, 0);
  const sent = (prefix: string) => db.notification.findMany({ where: { userId: f.residents[0], dedupeKey: { startsWith: `service:${prefix}` } } });
  const { joinedAt } = await db.serviceTemplateEnrollment.findFirstOrThrow({ where: { agreementId: f.agreementId } });
  const after = (days: number) => new Date(joinedAt.getTime() + days * 86_400_000);
  await sweepServiceNotices(after(360));
  expect(await sent("yearly:")).toEqual([]);
  for (const days of [367, 368]) await sweepServiceNotices(after(days));
  const [reminder, ...more] = await sent("yearly:");
  expect(more).toEqual([]);
  for (const text of ["sold by Fixture provider", "How often: Weekly", "3–5 homes: $187.00", "To cancel at any time"]) expect(reminder.body).toContain(text);
  await sweepServiceNotices(after(732));
  expect(await sent("yearly:")).toHaveLength(2);
  const change = { version: `test-${randomUUID()}`, announcedOn: "2027-01-01", effectiveOn: "2027-02-15", summary: "A test change." };
  for (let run = 0; run < 2; run++) await sweepServiceNotices(new Date(), change);
  expect(await sent(`terms:${change.version}`)).toHaveLength(1);
});

it("tells a resident their payment went through, and a provider what it was sent last month", async () => {
  const f = await failedMonth();
  await pay(f.residents[0], f.chargeId);
  await sweepServiceNotices();
  const service = (userId: string, prefix: string) => db.notification.findMany({ where: { userId, dedupeKey: { startsWith: `service:${prefix}` } } });
  expect((await service(f.residents[0], "receipt:"))[0].body).toContain("You paid $187.00");
  // Stripe emails the receipt itself, so ours stays in the app.
  expect(await db.outboxEvent.count({ where: { dedupeKey: { startsWith: `email:service:receipt:${f.chargeId}` } } })).toBe(0);

  const g = await declinedBill();
  vi.stubEnv("PROVIDER_PAY_GUARANTEE", "1");
  money.balance = 100_000;
  const paidOn = addDaysToDateKey(g.monthEnd, 41);
  await travel(paidOn);
  await work();
  await sweepServiceNotices();
  expect(await service(g.provider, "payout:")).toEqual([]);
  await travel(`${monthOf(paidOn.slice(0, 7), 1)}-02`);
  await sweepServiceNotices();
  await sweepServiceNotices();
  expect((await service(g.provider, "payout:")).map((row) => row.body)).toEqual([expect.stringContaining("sent $42.50")]);
});

it("moves a route day inside its month, lets a resident skip with notice, and bills only completed visits", async () => {
  const f = await award(3, "pool_care", POOL, "pool_care");
  const month = monthKey(2), day = (n: number) => `${month}-${String(n).padStart(2, "0")}`;
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, day(5));
  const subs = [];
  for (const index of [0, 1, 2]) { await join(f, index); subs.push(await saveCard(f, index)); }
  await travel(day(2));
  await generateRecurringMonth(planId, month);
  const dates = async (sub: string) => (await visits(sub, month)).map((visit) => visit.date);
  expect(await dates(subs[0])).toEqual([5, 12, 19, 26].map(day));
  const occurrence = async (n: number) => db.serviceOccurrence.findUniqueOrThrow({ where: { recurringPlanId_recurringLocalDate: { recurringPlanId: planId, recurringLocalDate: day(n) } } });
  const [o5, o12, o19, o26] = await Promise.all([5, 12, 19, 26].map(occurrence));
  const mail = (userId: string, prefix: string) => db.outboxEvent.count({ where: { dedupeKey: { startsWith: `email:${prefix}`, endsWith: userId } } });

  // Who may move, and where to.
  await expect(moveServiceDay(f.residents[0], o12.id, { date: day(13), reason: "weather" })).rejects.toMatchObject({ status: 404 });
  for (const date of [day(2), day(19), day(20)]) await expect(moveServiceDay(f.provider, o12.id, { date, reason: "weather" })).rejects.toMatchObject({ status: 409 });
  await moveServiceDay(f.provider, o19.id, { date: day(16), reason: "holiday" });
  await expect(moveServiceDay(f.provider, o12.id, { date: day(16), reason: "weather" })).rejects.toThrow("already have a service day");
  // The database holds the same line without the app.
  await expect(db.serviceOccurrence.update({ where: { id: o12.id }, data: { serviceDate: new Date(`${day(13)}T20:00:00Z`) } })).rejects.toThrow("immutable");
  await expect(db.serviceOccurrence.update({ where: { id: o12.id }, data: { movedToDate: day(20), serviceDate: new Date(`${day(20)}T20:00:00Z`) } })).rejects.toThrow("cannot move");

  await moveServiceDay(f.provider, o12.id, { date: day(14), reason: "weather" });
  await moveServiceDay(f.provider, o12.id, { date: day(14), reason: "weather" });
  expect(await occurrence(12)).toMatchObject({ recurringLocalDate: day(12), movedToDate: day(14) });
  const notice = await db.notification.findMany({ where: { userId: f.residents[1], dedupeKey: { startsWith: `visit-moved:${o12.id}` } } });
  expect(notice.map((row) => row.body)).toEqual([expect.stringContaining("because of the weather. Your price does not change.")]);
  expect(await mail(f.residents[1], `visit-moved:${o12.id}`)).toBe(1);
  expect(await db.adminAuditLog.count({ where: { targetId: planId, metadata: { path: ["operation"], equals: "recurring_day_moved" } } })).toBe(2);
  // Generating again neither repeats the day on its old date nor adds visits.
  expect(await generateRecurringMonth(planId, month)).toEqual({ created: 0 });

  // Skipping: only the payer, only with notice.
  const visitOn = async (sub: string, n: number) => (await visits(sub, month)).find((visit) => visit.date === day(n))!;
  const [v5, v26] = [await visitOn(subs[1], 5), await visitOn(subs[1], 26)];
  await expect(skipVisit(f.residents[0], v26.id)).rejects.toMatchObject({ status: 404 });
  await expect(db.serviceVisit.update({ where: { id: v26.id }, data: { skippedByResidentAt: new Date() } })).rejects.toThrow("24 hours");
  const mine = async (index: number) => (await getResidentHoaHub(f.residents[index])).communities[0].myVisits;
  expect((await mine(1)).map((visit) => [visit.serviceDate?.slice(0, 10), visit.skipUntil]).slice(0, 4)).toEqual([[day(5), day(3)], [day(14), day(13)], [day(16), day(15)], [day(26), day(24)]]);
  await travel(day(4));
  await expect(skipVisit(f.residents[1], v5.id)).rejects.toThrow("too late");
  await expect(db.serviceVisit.update({ where: { id: v5.id }, data: { status: "skipped", skippedByResidentAt: new Date() } })).rejects.toThrow("24 hours");
  await skipVisit(f.residents[1], v26.id);
  await skipVisit(f.residents[1], v26.id);
  expect(await mail(v26.id, "visit-skipped:")).toBe(1);
  expect(await db.notification.count({ where: { userId: f.provider, dedupeKey: `visit-skipped:${v26.id}` } })).toBe(1);
  expect((await mine(1)).find((visit) => visit.id === v26.id)).toMatchObject({ status: "skipped", skippedByResident: true });

  // A moved day is worked on its new date, not on the old one.
  const open = async (id: string) => (await db.serviceVisit.findMany({ where: { occurrenceId: id, status: { in: ["unscheduled", "scheduled"] } }, orderBy: { id: "asc" } }));
  await travel(day(12));
  await saveDayPlan(f.provider, o12.id, { publish: true, stops: (await open(o12.id)).map((visit, index) => ({ visitId: visit.id, stopRank: index + 1, windowStart: null, windowEnd: null, estimatedMinutes: null })) });
  const moved = await visitOn(subs[1], 12);
  await expect(db.serviceVisit.update({ where: { id: moved.id }, data: { status: "completed", completedAt: new Date() } })).rejects.toThrow();
  // Moving a published day carries the date shown to residents. A resident told late can still skip.
  await moveServiceDay(f.provider, o12.id, { date: day(13), reason: "provider" });
  expect((await db.serviceVisit.findUniqueOrThrow({ where: { id: moved.id } })).scheduledDate?.toISOString().slice(0, 10)).toBe(day(13));
  await skipVisit(f.residents[2], (await visitOn(subs[2], 12)).id);

  // Leaving between the old and the new date cancels the visit that has not happened.
  await travel(day(13));
  await finish(f, moved.id);
  await expect(moveServiceDay(f.provider, o12.id, { date: day(15), reason: "weather" })).rejects.toThrow("has started");
  await cancelServiceEnrollment(f.residents[0], f.requestId);
  expect((await visitOn(subs[0], 12)).status).toBe("cancelled");
  expect((await visitOn(subs[0], 5)).status).toBe("unscheduled");

  // The skipped visit costs nothing.
  await db.serviceVisit.updateMany({ where: { recurringSubscriptionId: subs[1], status: "unscheduled" }, data: { status: "blocked" } });
  await travel(`${monthOf(month, 1)}-02`);
  const bill = await sealRecurringMonth(planId, subs[1], month);
  expect(bill.amountCents).toBe((await visitOn(subs[1], 12)).cents);
  expect(o5.movedToDate).toBeNull();
  expect(o26.movedToDate).toBeNull();
});

it("marks a missed visit, gives the provider two more days, then closes it without a charge", async () => {
  // Other tests leave open visits behind, and the sweep covers every service.
  await db.serviceVisit.updateMany({ where: { recurringSubscriptionId: { not: null }, status: { in: ["unscheduled", "scheduled", "en_route", "in_progress"] } }, data: { status: "blocked" } });
  const f = await award(3, "pool_care", POOL, "pool_care");
  const month = monthKey(2), day = (n: number) => `${month}-${String(n).padStart(2, "0")}`;
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, day(5));
  const subs = [];
  for (const index of [0, 1, 2]) { await join(f, index); subs.push(await saveCard(f, index)); }
  await travel(day(2));
  await generateRecurringMonth(planId, month);
  const on = async (sub: string, n: number) => (await visits(sub, month)).find((visit) => visit.date === day(n))!;
  const titles = async (userId: string) => (await db.notification.findMany({ where: { userId, dedupeKey: { startsWith: "missed:" } }, orderBy: { createdAt: "asc" } })).map((row) => row.title);
  const { title: service } = await db.hoaServiceRequest.findUniqueOrThrow({ where: { id: f.requestId } });
  const mine = async (userId: string) => (await db.notification.findMany({ where: { userId, dedupeKey: { startsWith: "missed:" }, body: { startsWith: service } }, orderBy: { createdAt: "asc" } })).map((row) => row.title);
  const first = await on(subs[0], 5);

  // Not before the day is over, in the app or in the database.
  await travel(day(5));
  expect(await sweepMissedVisits()).toEqual({ missed: 0, closed: 0 });
  await expect(db.serviceVisit.update({ where: { id: first.id }, data: { missedAt: new Date() } })).rejects.toThrow("past day is missed");
  await complete(f, first);

  await travel(day(6));
  expect(await sweepMissedVisits()).toEqual({ missed: 2, closed: 0 });
  expect(await sweepMissedVisits()).toEqual({ missed: 0, closed: 0 });
  expect(await titles(f.residents[0])).toEqual([]);
  const [notice] = await db.notification.findMany({ where: { userId: f.residents[1], dedupeKey: { startsWith: "missed:" } } });
  expect(notice.title).toMatch(/^Your .* visit was missed$/);
  expect(notice.body).toContain("You are not charged for a missed visit.");
  expect(await titles(f.provider)).toEqual([expect.stringMatching(/^You missed 2 homes on /)]);
  expect(await mine(f.admin)).toEqual(["Fixture provider missed 2 homes"]);

  // One is made up in time; the other closes after the second day.
  await travel(day(7));
  await finish(f, (await on(subs[1], 5)).id);
  expect(await sweepMissedVisits()).toEqual({ missed: 0, closed: 0 });
  await travel(day(8));
  expect(await sweepMissedVisits()).toEqual({ missed: 0, closed: 1 });
  expect((await on(subs[2], 5)).status).toBe("skipped");
  expect((await titles(f.residents[2])).at(-1)).toMatch(/is closed$/);
  expect((await titles(f.residents[1])).length).toBe(1);

  // A second missed day within 30 days asks an admin to step in. Leaving cancels a visit still to be made up.
  await travel(day(13));
  expect(await sweepMissedVisits()).toEqual({ missed: 3, closed: 0 });
  expect(await mine(f.admin)).toContain("Fixture provider missed 2 service days in 30 days");
  await cancelServiceEnrollment(f.residents[1], f.requestId);
  expect((await on(subs[1], 12)).status).toBe("cancelled");
  // Moving a missed day gives a new date, and the record of the miss stays.
  await moveServiceDay(f.provider, (await on(subs[0], 12)).occurrenceId, { date: day(16), reason: "weather" });
  await travel(day(17));
  expect(await sweepMissedVisits()).toEqual({ missed: 0, closed: 0 });
  await travel(day(19));
  expect(await sweepMissedVisits()).toEqual({ missed: 0, closed: 2 });

  const rows = (await listMissedDays()).filter((row) => row.service === service);
  expect(rows.map((row) => [row.date, row.recentMissedDays])).toEqual([[day(16), 2], [day(5), 1]]);
  expect(rows[1].homes.map((home) => home.outcome).sort()).toEqual(["completed late", "not done"]);

  // Only completed visits are billed, including the one made up late.
  await db.serviceVisit.updateMany({ where: { recurringSubscriptionId: subs[1], status: "unscheduled" }, data: { status: "blocked" } });
  await travel(`${monthOf(month, 1)}-02`);
  expect((await sealRecurringMonth(planId, subs[1], month)).amountCents).toBe((await on(subs[1], 5)).cents);
});

it("pauses a home while its resident is away, without counting or billing it, and brings it back on resume", async () => {
  const f = await award(3, "pool_care", POOL, "pool_care");
  const [m1, m2] = [2, 3].map(monthKey);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${m1}-05`);
  const subs: string[] = [];
  for (let index = 0; index < 3; index++) { await join(f, index); subs.push(await saveCard(f, index)); }
  await travel(addDaysToDateKey(`${m1}-05`, -7));
  await generateRecurringMonth(planId, m1);
  const all = await visits(subs[0], m1);
  const pause = (on: boolean, index = 0) => setServicePause(f.residents[index], f.requestId, on);
  const told = (userId: string) => db.notification.findMany({ where: { userId, dedupeKey: { startsWith: "home-" } }, orderBy: { createdAt: "asc" } });

  // Only the resident who pays. The database holds visits for a real pause only.
  await expect(setServicePause(f.manager, f.requestId, true)).rejects.toMatchObject({ status: 409 });
  await expect(db.serviceVisit.update({ where: { id: all[3].id }, data: { status: "cancelled", paymentHeld: true } })).rejects.toThrow("Only a pause holds a visit");

  // The day before the second visit: that one is too close to stop.
  await travel(addDaysToDateKey(all[1].date, -1));
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ paused: false, homesReady: 3 });
  await pause(true);
  await pause(true);
  expect((await visits(subs[0], m1)).slice(1).map((visit) => visit.status)).toEqual(["unscheduled", ...all.slice(2).map(() => "cancelled")]);
  await expect(db.serviceVisit.update({ where: { id: all[1].id }, data: { status: "cancelled", paymentHeld: true } })).rejects.toThrow("Only a pause holds a visit");
  expect((await visits(subs[1], m1)).map((visit) => visit.status)).not.toContain("cancelled");
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ state: "active", paused: true, homesReady: 2 });
  expect((await getServiceEnrollment(f.residents[1], f.requestId)).billing).toMatchObject({ paused: false, homesReady: 2 });
  expect((await told(f.residents[0])).map((row) => row.body)).toEqual([expect.stringContaining("too close to stop")]);
  expect((await told(f.provider)).map((row) => row.body)).toEqual([expect.stringContaining("Please do not visit Unit 0")]);

  // Next month is counted without it, and it gets no visits.
  await travel(addDaysToDateKey(`${m2}-01`, -7));
  await generateRecurringMonth(planId, m2);
  expect(await db.recurringPlanMonth.findUniqueOrThrow({ where: { planId_month: { planId, month: m2 } } })).toMatchObject({ countedHomes: 2 });
  expect(await visits(subs[0], m2)).toEqual([]);
  await expect(db.serviceVisit.updateMany({ where: { recurringSubscriptionId: subs[0], paymentHeld: true }, data: { status: "unscheduled", paymentHeld: false } })).rejects.toThrow();

  // Back home on the 2nd: visits return from two days ahead, at the month's counted price.
  await travel(`${m2}-02`);
  await pause(false);
  await pause(false);
  await generateRecurringMonth(planId, m2);
  const back = await visits(subs[0], m2);
  expect(back.map((visit) => visit.date)).toEqual((await visits(subs[1], m2)).map((visit) => visit.date).filter((date) => date >= `${m2}-04`));
  expect(back.every((visit) => visit.status === "unscheduled")).toBe(true);
  expect(await told(f.residents[0])).toHaveLength(2);
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ paused: false, homesReady: 3 });

  // A short trip: visits already planned come back, except the ones too close.
  await pause(true);
  expect((await visits(subs[0], m2)).some((visit) => visit.status === "cancelled")).toBe(true);
  await pause(false);
  expect((await visits(subs[0], m2)).map((visit) => visit.status)).toEqual(back.map(() => "unscheduled"));

  // Leaving still works while paused.
  await pause(true);
  await cancelServiceEnrollment(f.residents[0], f.requestId);
  await expect(pause(false)).rejects.toMatchObject({ status: 409 });
});

it("keeps a paused home off the route when its overdue bill is paid, until the resident resumes", async () => {
  const f = await failedMonth();
  await travel(f.day(3));
  await work();
  await setServicePause(f.residents[0], f.requestId, true);
  await travel(f.day(7));
  await work();
  const sub = () => db.recurringSubscription.findUniqueOrThrow({ where: { id: f.subs[0] } });
  expect((await sub()).paymentPausedAt).not.toBeNull();
  const { paymentMethodId } = await db.recurringCharge.findUniqueOrThrow({ where: { id: f.chargeId } });
  money.intents.set(`pi_${f.chargeId}`, { ...money.intents.get(`pi_${f.chargeId}`)!, status: "succeeded", payment_method: paymentMethodId, latest_charge: `ch_${f.chargeId}` });
  await getRecurringRecovery(f.residents[0], f.chargeId);
  expect(await applyPaymentPause(f.subs[0])).toBeNull();
  expect(await sub()).toMatchObject({ paymentPausedAt: null, residentPausedAt: expect.any(Date) });
  const open = async () => (await visits(f.subs[0], f.m2)).filter((visit) => visit.date > f.day(9) && visit.status === "unscheduled");
  expect(await open()).toEqual([]);
  await setServicePause(f.residents[0], f.requestId, false);
  expect((await open()).length).toBeGreaterThan(0);
});

it("tells residents first, and the provider after 30 days, that a service is below its minimum homes", async () => {
  const f = await award(3, "pool_care", POOL, "pool_care");
  const anchor = `${monthKey(2)}-05`;
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, anchor);
  for (let index = 0; index < 2; index++) { await join(f, index); await saveCard(f, index); }
  const since = async () => (await db.recurringPlan.findUniqueOrThrow({ where: { id: planId } })).belowMinimumSince;
  const told = async (userId: string) => (await db.notification.findMany({ where: { userId, dedupeKey: { contains: `:${planId}:`, startsWith: "minimum-homes:" } }, orderBy: { createdAt: "asc" } })).map((row) => row.title);
  const on = async (date: string) => { await travel(date); await sweepMinimumHomes(); await sweepMinimumHomes(); };

  // Before the first service day there is nothing to be below.
  await on(addDaysToDateKey(anchor, -1));
  expect(await since()).toBeNull();
  await on(anchor);
  expect(await since()).toBe(anchor);
  expect(await told(f.residents[0])).toEqual([expect.stringContaining("needs 1 more home")]);
  expect(await told(f.provider)).toEqual([]);

  // A third home resets the clock. Pausing it starts a new one.
  await join(f, 2);
  await saveCard(f, 2);
  await on(addDaysToDateKey(anchor, 20));
  expect(await since()).toBeNull();
  await setServicePause(f.residents[2], f.requestId, true);
  const again = addDaysToDateKey(anchor, 21);
  await on(again);
  await on(addDaysToDateKey(again, 29));
  expect(await told(f.provider)).toEqual([]);
  await on(addDaysToDateKey(again, 30));
  expect(await since()).toBe(again);
  expect(await told(f.residents[0])).toHaveLength(3);
  expect(await told(f.residents[2])).toHaveLength(2);
  expect(await told(f.provider)).toEqual([expect.stringContaining("below 3 homes for 30 days")]);

  // Nothing ended by itself; the provider decides, with the usual notice.
  expect(await db.recurringPlan.findUniqueOrThrow({ where: { id: planId } })).toMatchObject({ status: "active", endEffectiveDate: null });
  await endRecurringPlan(f.provider, planId);
  expect(await db.recurringPlan.findUniqueOrThrow({ where: { id: planId } })).toMatchObject({ status: "ending" });
  await on(addDaysToDateKey(again, 31));
  expect(await told(f.provider)).toHaveLength(1);
});

it("records each time an admin opens one home's access notes (#142)", async () => {
  const f = await award(5, "pool_care", POOL, "pool_care");
  vi.stubEnv("ACCESS_NOTES_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
  await saveResidentAccessNotes(f.residents[0], "Gate 4417", { gardener: "Skip the roses" });
  const { unitId } = await db.communityMembership.findFirstOrThrow({ where: { userId: f.residents[0], communityId: f.communityId } });
  expect(await viewAccessNotesAsAdmin(f.manager, f.communityId, unitId!)).toMatch(/^Gate 4417\n.+: Skip the roses$/);
  await expect(viewAccessNotesAsAdmin(f.manager, "another-community", unitId!)).rejects.toMatchObject({ status: 404 });
  const looks = await db.adminAuditLog.findMany({ where: { action: "hoa_unit_access_notes_viewed", targetId: unitId! } });
  expect(looks).toMatchObject([{ actorUserId: f.manager, communityId: f.communityId }]);
  expect(JSON.stringify(looks)).not.toContain("4417");
});

it("shows a provider the home's notes and its own service's, not another service's (#142)", async () => {
  const f = await award(5, "pool_care", POOL, "pool_care");
  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  for (let index = 0; index < 5; index++) await join(f, index);
  for (let index = 0; index < 5; index++) await saveCard(f, index);
  vi.stubEnv("ACCESS_NOTES_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
  expect((await getResidentAccessNotes(f.residents[0])).home!.services).toMatchObject([{ serviceKey: "pool_care", notes: null }]);
  await saveResidentAccessNotes(f.residents[0], "Gate 4417", { pool_care: "Pump by the shed", gardener: "Skip the roses" });
  await travel(addDaysToDateKey(`${month}-05`, -7));
  expect(await generateRecurringMonth(planId, month)).toEqual({ created: 20 });
  const stops = Object.values((await getProviderHoaWorkspace(f.provider)).occurrencesByAgreement).flat().flatMap((day) => day.visits);
  const notes = new Set(stops.map((stop) => stop.accessNotes));
  expect(notes).toEqual(new Set(["Gate 4417\nPump by the shed", null]));
});

it("tells interested neighbors once when residents can join a standard service (#127)", async () => {
  const f = await award(5, "pool_care", POOL, "pool_care");
  const visitor = `visitor-${randomUUID()}@example.com`;
  await db.serviceInterest.createMany({ data: [
    { serviceKey: "pool_care", userId: f.residents[0], communityId: f.communityId },
    { serviceKey: "pool_care", email: visitor, addressLine1: "1 Visitor Lane", postalCode: "92618", communityId: f.communityId },
  ] });
  const options = async () => (await listServiceInterestSummary()).find((row) => row.communityId === f.communityId)?.launchRequests?.map(({ id }) => id);
  const notices = () => db.notification.count({ where: { userId: f.residents[0], dedupeKey: { startsWith: "service-launch:" } } });

  // Nobody can join while standard services are switched off.
  vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "0");
  expect(await options()).toEqual([]);
  await expect(sendServiceLaunchNotices("pool_care", f.communityId, f.requestId)).rejects.toMatchObject({ status: 409 });

  vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1");
  expect(await options()).toEqual([f.requestId]);
  await expect(sendServiceLaunchNotices("gardener", f.communityId, f.requestId)).rejects.toMatchObject({ status: 409 });
  expect(await sendServiceLaunchNotices("pool_care", f.communityId, f.requestId)).toEqual({ notified: 2, remaining: 0 });
  expect(await sendServiceLaunchNotices("pool_care", f.communityId, f.requestId)).toEqual({ notified: 0, remaining: 0 });
  expect(await notices()).toBe(1);
  expect(await db.outboxEvent.count({ where: { dedupeKey: { endsWith: visitor } } })).toBe(1);

  // A service that ended takes no new homes.
  await db.hoaServiceRequest.update({ where: { id: f.requestId }, data: { status: "completed" } });
  expect(await options()).toEqual([]);
});

it("counts the homes that joined from a resident's invite link (#120)", async () => {
  const f = await award(5, "pool_care", POOL, "pool_care");
  vi.stubEnv("PUBLIC_REQUEST_SHARING", "1");
  vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1");
  const [inviter, neighbor, another] = f.residents;
  await db.communityUnit.updateMany({ where: { communityId: f.communityId }, data: { occupancyStatus: "occupied" } });
  try {
    await join(f, 0);
    // The link opens the public page, so there is none until the manager shares it.
    expect(await getInviteStatus(inviter, f.requestId)).toEqual({ available: false, joinedFromLink: 0 });
    await setRequestSharing(f.manager, f.requestId, "enable");
    expect(await getInviteStatus(inviter, f.requestId)).toEqual({ available: true, joinedFromLink: 0 });
    // Only a resident who joined can invite.
    await expect(createNeighborInvite(neighbor, f.requestId)).rejects.toMatchObject({ status: 409 });

    const invite = await createNeighborInvite(inviter, f.requestId);
    expect(invite.message).toContain("If 5 more homes in our community join");
    expect(invite.message).toContain("from $187 to $170.50 per month");
    expect((await createNeighborInvite(inviter, f.requestId)).url).toBe(invite.url);

    // The neighbor opens the link and sees the price before signing in.
    const link = new URL(invite.url);
    const [, , communityToken, , requestToken] = link.pathname.split("/");
    expect((await getPublicRequest(communityToken, requestToken))?.standardPrice).toMatchObject({ fromCents: 18_700, homesJoined: 1, homesToNextTier: 5, nextTierCents: 17_050 });
    // The community page shows the same price (#129).
    expect((await getPublicCommunity(communityToken))?.requests[0]?.standardPrice).toMatchObject({ fromCents: 18_700, nextTierCents: 17_050 });

    const code = link.searchParams.get("ref")!;
    await join(f, 1, plain, code);
    expect(await getInviteStatus(inviter, f.requestId)).toEqual({ available: true, joinedFromLink: 1 });
    // Leaving and joining again is still one home; joining without the link counts nothing.
    await cancelServiceEnrollment(neighbor, f.requestId);
    await join(f, 1, plain, code);
    await join(f, 2);
    expect((await getInviteStatus(inviter, f.requestId)).joinedFromLink).toBe(1);
    expect((await getInviteStatus(another, f.requestId)).joinedFromLink).toBe(0);

    await setRequestSharing(f.manager, f.requestId, "disable");
    expect(await getInviteStatus(inviter, f.requestId)).toEqual({ available: false, joinedFromLink: 1 });
  } finally { vi.unstubAllEnvs(); }
});

/** Each home picks the most expensive answers, so every option on the rate card is in the price. */
it.each([["pool_care", "pool_care"], ["gardener", "lawn"]])("first charges exactly the price shown before joining: %s (#118)", async (serviceKey, trade) => {
  const template = getServiceTemplate(serviceKey)!;
  const card = { serviceKey, tierCents: { "3_5": 9_000, "6_9": 8_000, "10_19": 7_000, "20_plus": 6_000 },
    adjustmentCents: Object.fromEntries(pricedQuestions(template).map((question) => [question.key, Object.fromEntries(question.answers.filter((answer) => !answer.baseline).map((answer, index) => [answer.key, 700 * (index + 1)]))])) };
  const answers = Object.fromEntries(template.priceQuestions.map((question) => [question.key, question.answers.at(-1)!.key]));
  const f = await award(3, serviceKey, card, trade);
  // What the resident sees before joining.
  const shown = (await getServiceEnrollment(f.residents[0], f.requestId, answers)).quote;
  expect(shown.lines.filter((line) => line.kind === "option")).toHaveLength(pricedQuestions(template).length);
  expect(shown.lines.reduce((sum, line) => sum + line.cents, 0)).toBe(shown.totalCents);

  const month = monthKey(2);
  const { id: planId } = await setFirstServiceDate(f.provider, f.agreementId, `${month}-05`);
  await join(f, 0, answers);
  const subscriptionId = await saveCard(f, 0);
  await travel(addDaysToDateKey(`${month}-05`, -7));
  await generateRecurringMonth(planId, month);
  const planned = await visits(subscriptionId, month);
  for (const visit of planned) await complete(f, visit);

  await travel(`${monthOf(month, 1)}-01`);
  const bill = await sealRecurringMonth(planId, subscriptionId, month);
  const charge = await prepareRecurringCharge({ monthlyBillId: bill.id });
  await chargeRecurringSource({ monthlyBillId: bill.id }).catch(() => undefined);
  const units = template.priceUnit === "per_home_per_month" ? 1 : planned.length;
  expect(units).toBeGreaterThan(0);
  expect(money.intents.get(`pi_${charge.id}`)).toMatchObject({ amount: shown.totalCents * units });
  expect(charge).toMatchObject({ amountCents: shown.totalCents * units, platformFeeCents: shown.feeCents * units, providerAmountCents: shown.providerCents * units });
});

it("covers every service that can be presented in the first-charge test (#118, #145)", () => {
  expect(SERVICE_TEMPLATES.map((template) => template.serviceKey).filter((key) => salesTaxRule("CA", key)).sort()).toEqual(["gardener", "pool_care"]);
});

it("changes to a backup provider only for the residents who accept it, and pays each provider for its own visits (#141, #146)", async () => {
  const f = await award(6, "pool_care", POOL, "pool_care");
  const admin = await db.user.findUniqueOrThrow({ where: { id: f.admin } });
  const [m1, m2] = [2, 3].map(monthKey), anchor = `${m1}-01`;
  const { id: oldPlan } = await setFirstServiceDate(f.provider, f.agreementId, anchor);
  for (let index = 0; index < 6; index++) await join(f, index);
  const subs: string[] = [];
  for (let index = 0; index < 5; index++) subs.push(await saveCard(f, index));
  await travel(addDaysToDateKey(anchor, -7));
  await generateRecurringMonth(oldPlan, m1);
  const planned = await visits(subs[0], m1);
  await complete(f, planned[0]);

  // Two providers win the same service again: one costs more for a spa, one costs less.
  const cheaper = { ...POOL, tierCents: { ...POOL.tierCents, "3_5": 16_000 } };
  const dearer = { ...cheaper, adjustmentCents: { ...POOL.adjustmentCents, spa: { yes: 1_600 } } };
  const costly = await awardTo(admin, f.manager, f.communityId, `ratecard-${randomUUID()}`, "pool_care", dearer, "pool_care");
  const backup = await awardTo(admin, f.manager, f.communityId, `ratecard-${randomUUID()}`, "pool_care", cheaper, "pool_care");
  const listed = async () => (await listReplaceableServices()).find((row) => row.agreementId === f.agreementId)!;
  expect(Object.fromEntries((await listed()).candidates.map((row) => [row.agreementId, row.status]))).toEqual({ [costly.agreementId]: "costs_more", [backup.agreementId]: "no_first_date" });
  const day = addDaysToDateKey(planned[0].date, 15);
  const { id: newPlan } = await setFirstServiceDate(backup.provider, backup.agreementId, day);
  await setFirstServiceDate(costly.provider, costly.agreementId, day);
  expect((await listed()).candidates).toContainEqual(expect.objectContaining({ agreementId: backup.agreementId, status: "ready", startDate: day }));

  const move = (toAgreementId: string, expectedStartDate = day) => replaceProvider(f.admin, { fromAgreementId: f.agreementId, toAgreementId, expectedStartDate });
  await expect(move(costly.agreementId)).rejects.toThrow("costs more");
  await expect(move(backup.agreementId, addDaysToDateKey(day, 7))).rejects.toThrow("first possible date changed");
  const record = (toAgreementId: string, createdByUserId: string) => db.serviceReplacement.create({ data: { id: randomUUID(), fromAgreementId: f.agreementId, toAgreementId, startDate: day, createdByUserId } });
  await expect(record(costly.agreementId, f.admin)).rejects.toThrow("cannot cost any home more");
  await expect(record(backup.agreementId, f.manager)).rejects.toThrow("Only an active admin");

  expect(await move(backup.agreementId)).toMatchObject({ startDate: day, homes: 6 });
  expect(await move(backup.agreementId)).toMatchObject({ already: true });
  // Nobody is signed up or billed by the new provider until they accept its contract.
  expect(await db.serviceTemplateEnrollment.count({ where: { agreementId: backup.agreementId } })).toBe(0);
  expect(await db.recurringSubscription.count({ where: { planId: newPlan } })).toBe(0);
  expect(await db.recurringPlan.findUniqueOrThrow({ where: { id: oldPlan } })).toMatchObject({ status: "ending", endEffectiveDate: day });
  expect((await visits(subs[0], m1)).filter((visit) => visit.date >= day).every((visit) => visit.status === "cancelled")).toBe(true);
  const told = async (userId: string, title: string) => (await db.notification.findMany({ where: { userId, title: { contains: title } } })).map((row) => row.body);
  expect(await told(f.residents[0], "Choose if")).toEqual([expect.stringMatching(/accept its contract.*If you do nothing, your service ends/)]);
  expect(await told(f.provider, "moves to another provider")).toHaveLength(1);
  expect(await told(backup.provider, "You can take over")).toEqual([expect.stringContaining("6 homes")]);
  expect((await getServiceEnrollment(f.residents[0], f.requestId)).billing).toMatchObject({ state: "ending", replacement: { startDate: day } });

  // Three accept. Their visits start on the day of the change, so the two providers never overlap.
  const taking = { ...f, ...backup };
  const accepted: string[] = [];
  for (let index = 0; index < 3; index++) { await join(taking, index); accepted.push(await saveCard(taking, index)); }
  expect((await db.recurringSubscription.findMany({ where: { planId: newPlan } })).map((row) => row.startDate)).toEqual([day, day, day]);

  await travel(day);
  await runRecurringPlanLifecycle();
  await sweepServiceNotices();
  expect(await db.recurringPlan.findUniqueOrThrow({ where: { id: oldPlan } })).toMatchObject({ status: "ended" });
  expect(await db.recurringSubscription.count({ where: { planId: newPlan, status: "active" } })).toBe(3);
  const next = (await visits(accepted[0], day.slice(0, 7)))[0];
  expect(next.date).toBe(day);
  await complete(taking, next);
  expect(await db.serviceVisit.count({ where: { recurringSubscriptionId: { in: subs }, occurrence: { recurringLocalDate: { gte: day } }, status: { not: "cancelled" } } })).toBe(0);

  await travel(`${m2}-01`);
  await db.serviceVisit.updateMany({ where: { recurringSubscriptionId: { in: [subs[0], accepted[0]] }, status: { in: ["scheduled", "unscheduled"] } }, data: { status: "skipped", statusChangedAt: new Date() } });
  const bills = [await sealRecurringMonth(oldPlan, subs[0], m1), await sealRecurringMonth(newPlan, accepted[0], m1)];
  const charges = [];
  for (const bill of bills) charges.push(await prepareRecurringCharge({ monthlyBillId: bill.id }));
  expect(charges).toMatchObject([{ providerUserId: f.provider, providerAmountCents: planned[0].cents }, { providerUserId: backup.provider, providerAmountCents: next.cents }]);
});
