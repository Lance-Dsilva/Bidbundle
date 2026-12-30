import "server-only";
/**
 * Residents join an awarded standard service (#122 part 2).
 *
 * A resident answers the service's price questions (pool size, spa) and sees
 * the all-in price for the current group size: the provider's rate card plus
 * Bundleen's fee (#137). Joining and cancelling charge nothing. Monthly billing
 * (part 3, rate-card-billing.ts) needs a separate consent and a saved card. The database re-checks every join (ServiceTemplateEnrollment guard).
 */
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { HoaWorkflowError, requireActiveResident } from "@/lib/server/hoa";
import { FeeConfigError, readFeeConfig } from "@/lib/server/fee-config";
import { recordInviteJoin } from "@/lib/server/neighbor-invite-joins";
import { RESIDENT_TERMS_VERSION } from "@/content/legal/resident-terms";
import { providerSeller, type Seller } from "@/lib/server/provider-seller";
import { assertServiceTakesResidents } from "@/lib/server/provider-coverage-lapse";
import { requireHomeResidency } from "@/lib/server/home-residency";
import { requestTemplate } from "@/lib/server/service-template-requests";
import { SERVICE_ENROLLMENT_STATUSES } from "@/lib/service-templates/display";
import { answerPrices, baselineAnswers, residentQuote, residentTierQuotes, type AnswerPrice, type ResidentQuote, type TierQuote } from "@/lib/service-templates/resident-quote";
import type { FeeConfig } from "@/lib/resident-price";
import { sendServiceNotices } from "@/lib/server/service-notices";
import { assertPlanTakesHomes, enrollmentBilling, pricedHomes, rateCardBillingEnabled, type EnrollmentBillingView } from "@/lib/server/rate-card-billing";
import type { RateCard, ServiceTemplate } from "@/lib/service-templates/schema";

export type ServiceEnrollmentView = {
  /** The provider sells the service; Bundleen is its payment agent (#146). */
  seller: Seller;
  termsVersion: string;
  requestId: string;
  /** home_detail questions are saved to the home and reused by other services (#118). */
  questions: Array<{ key: string; label: string; kind: "home_detail" | "service_detail"; answers: Array<{ key: string; label: string }> }>;
  /** Homes joined now, not counting a home that has not joined. */
  homesJoined: number;
  /** Billing is open, so the price counts homes with a saved card, not every joined home. */
  countsSavedCards: boolean;
  /** The resident's home is enrolled (by them or by another resident of the home). */
  joined: boolean;
  /** Only the resident who joined can cancel. */
  joinedByYou: boolean;
  joinedAt: string | null;
  answers: Record<string, string> | null;
  /** Price for the resident's home at the group size they would be (or are) part of. */
  quote: ResidentQuote;
  /** The answers `quote` was priced for (the cheapest ones until the resident answers). */
  quotedAnswers: Record<string, string>;
  /** The same home's all-in price at every group size, for `quotedAnswers`. */
  tiers: TierQuote[];
  /** This service's home-detail answers already saved for the resident's home. */
  savedHomeDetails: Record<string, string>;
  /** What each answer adds, all-in, priced against `quotedAnswers` (shown next to each choice). */
  answerPrices: Record<string, Record<string, AnswerPrice>>;
  /** Each question's base answer, so a half-answered form can still be priced. */
  baseAnswers: Record<string, string>;
  /** Monthly billing for a joined home. Null while billing is off or the home has not joined. */
  billing: EnrollmentBillingView | null;
};

type Client = Pick<Prisma.TransactionClient, "hoaServiceRequest" | "serviceTemplateEnrollment" | "serviceReplacement" | "serviceAgreement" | "communityUnitHomeDetail" | "recurringPlan" | "recurringSubscription" | "recurringPlanMonth" | "recurringCharge" | "serviceVisit">;

function feeConfig() {
  try {
    return readFeeConfig();
  } catch (error) {
    if (error instanceof FeeConfigError) throw new HoaWorkflowError("Prices are temporarily unavailable.", 503);
    throw error;
  }
}

/** Accepts only the template's own question and answer keys. */
export function parseAnswers(template: ServiceTemplate, input: unknown): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new HoaWorkflowError("Answer each question about your home.", 400);
  const answers = input as Record<string, unknown>;
  const keys = Object.keys(answers);
  if (keys.length !== template.priceQuestions.length) throw new HoaWorkflowError("Answer each question about your home.", 400);
  for (const question of template.priceQuestions) {
    const value = answers[question.key];
    if (typeof value !== "string" || !question.answers.some((answer) => answer.key === value)) {
      throw new HoaWorkflowError(`Choose an answer for “${question.label}”.`, 400);
    }
  }
  return answers as Record<string, string>;
}

/**
 * Residency comes first, from the request's own HOA. A request that does not
 * exist and one the user cannot see get the same answer.
 */
async function authorize(client: Pick<Client, "hoaServiceRequest">, userId: string, requestId: string) {
  const request = await client.hoaServiceRequest.findUnique({ where: { id: requestId }, select: { communityId: true, serviceTemplateKey: true } });
  if (!request || !request.serviceTemplateKey) throw new HoaWorkflowError("Service not found.", 404);
  try {
    return { ...(await requireActiveResident(userId, request.communityId)), communityId: request.communityId };
  } catch (error) {
    if (error instanceof HoaWorkflowError && error.status === 403) throw new HoaWorkflowError("Service not found.", 404);
    throw error;
  }
}

async function load(client: Client, userId: string, requestId: string) {
  const membership = await authorize(client, userId, requestId);
  const request = await client.hoaServiceRequest.findUnique({
    where: { id: requestId },
    include: { agreement: { include: { rateCard: true, provider: { select: { fullName: true, providerProfile: { select: { companyName: true, licenseNumber: true, licenseState: true } } } } } } },
  });
  if (!request || !request.serviceTemplateKey || request.communityId !== membership.communityId) throw new HoaWorkflowError("Service not found.", 404);
  const template = requestTemplate(request)!;
  const agreement = request.agreement;
  if (["completed", "cancelled", "failed"].includes(request.status)) throw new HoaWorkflowError("This service has ended.", 409);
  if (!SERVICE_ENROLLMENT_STATUSES.includes(request.status) || !agreement || agreement.status !== "active" || !agreement.rateCard) {
    throw new HoaWorkflowError("You can join once a provider is ready for this service.", 409);
  }
  if (!membership.unitId) throw new HoaWorkflowError("Your membership is not linked to a home. Contact your HOA manager.", 409);
  const rateCard = agreement.rateCard.rateCard as RateCard;
  // Sequential: interactive transactions run one query at a time.
  const homesJoined = await client.serviceTemplateEnrollment.count({ where: { agreementId: agreement.id, status: "active" } });
  const mine = await client.serviceTemplateEnrollment.findFirst({ where: { agreementId: agreement.id, unitId: membership.unitId, status: "active" } });
  const homeDetails = await client.communityUnitHomeDetail.findMany({ where: { unitId: membership.unitId }, select: { detailKey: true, answerKey: true } });
  const cardHomes = await pricedHomes(client, agreement.id, mine?.id ?? null);
  return { request, membership: { ...membership, unitId: membership.unitId }, template, agreement, rateCard, homesJoined, cardHomes, mine, homeDetails, userId };
}

/** Who sells this service: as recorded for a home that joined, else the provider today. */
function sellerOf({ agreement, mine }: Awaited<ReturnType<typeof load>>): Seller {
  const today = providerSeller(agreement.provider);
  return mine?.sellerName ? { ...today, name: mine.sellerName } : today;
}

/** Saved home details this template asks, keeping only answers the template offers. */
function savedHomeDetailsFor(template: ServiceTemplate, details: Array<{ detailKey: string; answerKey: string }>) {
  const saved: Record<string, string> = {};
  for (const question of template.priceQuestions) {
    if (question.kind !== "home_detail") continue;
    const detail = details.find((row) => row.detailKey === question.key);
    if (detail && question.answers.some((answer) => answer.key === detail.answerKey)) saved[question.key] = detail.answerKey;
  }
  return saved;
}

function view(loaded: Awaited<ReturnType<typeof load>>, answersInput?: unknown, currentFees?: FeeConfig): Omit<ServiceEnrollmentView, "billing"> {
  const { template, rateCard, homesJoined, mine } = loaded;
  // A joined home is priced with the fee settings its sign-up recorded, as its bills will be (#118).
  const fees: FeeConfig = mine && mine.feeBps != null && mine.feeMinCents != null
    ? { feeBps: mine.feeBps, feeMinCents: mine.feeMinCents }
    : currentFees ?? feeConfig();
  const saved = (mine?.answers as Record<string, string> | undefined) ?? null;
  const savedHomeDetails = savedHomeDetailsFor(template, loaded.homeDetails);
  // Before the resident answers: the home's saved details, base answers for the rest,
  // so the card can show amounts for the details already on screen.
  const quotedAnswers = answersInput !== undefined ? parseAnswers(template, answersInput) : saved ?? { ...baselineAnswers(template), ...savedHomeDetails };
  // A home not yet joined is priced as one more home in the group.
  // Once billing is open, only homes with a saved card count, as on the bill.
  const homeCount = loaded.cardHomes ?? (mine ? homesJoined : homesJoined + 1);
  return {
    requestId: loaded.request.id,
    seller: sellerOf(loaded),
    termsVersion: RESIDENT_TERMS_VERSION,
    questions: template.priceQuestions.map((question) => ({ key: question.key, label: question.label, kind: question.kind, answers: question.answers.map(({ key, label }) => ({ key, label })) })),
    homesJoined,
    countsSavedCards: loaded.cardHomes !== null,
    joined: Boolean(mine),
    joinedByYou: mine?.payerUserId === loaded.userId,
    joinedAt: mine?.joinedAt.toISOString() ?? null,
    answers: saved,
    quote: residentQuote(template, rateCard, homeCount, quotedAnswers, fees),
    quotedAnswers,
    tiers: residentTierQuotes(template, rateCard, quotedAnswers, fees),
    savedHomeDetails,
    answerPrices: answerPrices(template, rateCard, homeCount, quotedAnswers, fees),
    baseAnswers: baselineAnswers(template),
  };
}

async function withBilling(client: Client, loaded: Awaited<ReturnType<typeof load>>, answers?: unknown): Promise<ServiceEnrollmentView> {
  return { ...view(loaded, answers), billing: await enrollmentBilling(client, loaded.agreement.id, loaded.template, loaded.rateCard, loaded.mine, loaded.userId) };
}

/** The resident's view, optionally priced for answers they are trying out. */
export async function getServiceEnrollment(userId: string, requestId: string, answers?: unknown) {
  return withBilling(db, await load(db, userId, requestId), answers);
}

/**
 * Joins the resident's home. The price shown must still be the price: if more
 * homes joined or left in the meantime and the group moved to another size band,
 * `expectedTotalCents` no longer matches and the resident reviews the new price.
 */
export async function joinServiceEnrollment(userId: string, requestId: string, input: { answers: unknown; expectedTotalCents: number; acceptedTermsVersion: string; acceptedSeller: string }, inviteCode?: string) {
  await authorize(db, userId, requestId);
  const result = await db.$transaction(async (tx) => {
    // Serialise joins for this service so the group size is exact.
    await tx.$queryRaw`SELECT "id" FROM "ServiceAgreement" WHERE "requestId" = ${requestId} FOR UPDATE`;
    const loaded = await load(tx, userId, requestId);
    if (loaded.mine) throw new HoaWorkflowError("Your home has already joined this service.", 409);
    await requireHomeResidency(tx, loaded.membership.id);
    await assertServiceTakesResidents(tx, loaded.agreement.id);
    if (rateCardBillingEnabled()) await assertPlanTakesHomes(tx, loaded.agreement.id, userId);
    // One fee setting for the price shown and the price recorded (#118).
    const fees = feeConfig();
    const priced = view(loaded, input.answers, fees);
    if (priced.quote.totalCents !== input.expectedTotalCents) {
      throw new HoaWorkflowError("The price changed while you were deciding. Review the new price and join again.", 409);
    }
    const answers = parseAnswers(loaded.template, input.answers);
    // The resident accepts this seller's contract and Bundleen's terms (#146), as shown.
    const seller = sellerOf(loaded).name;
    if (input.acceptedTermsVersion !== RESIDENT_TERMS_VERSION || input.acceptedSeller !== seller) {
      throw new HoaWorkflowError("The terms changed. Refresh, review them and join again.", 409);
    }
    await tx.serviceTemplateEnrollment.create({
      data: {
        id: randomUUID(), agreementId: loaded.agreement.id, requestId, communityId: loaded.request.communityId,
        unitId: loaded.membership.unitId, membershipId: loaded.membership.id, payerUserId: userId,
        answers, templateHash: loaded.agreement.rateCard!.templateHash, feeBps: fees.feeBps, feeMinCents: fees.feeMinCents,
        sellerName: seller, termsVersion: RESIDENT_TERMS_VERSION, termsAcceptedAt: new Date(),
      },
    });
    await recordInviteJoin(tx, { code: inviteCode, userId, requestId, unitId: loaded.membership.unitId });
    // Home details belong to the home: later services start from them (#118).
    // One native upsert per detail, in key order, so joins of different services
    // on the same home neither collide on insert nor deadlock.
    const unitId = loaded.membership.unitId;
    const details = loaded.template.priceQuestions.filter((question) => question.kind === "home_detail").map((question) => question.key).sort();
    for (const detailKey of details) {
      await tx.$executeRaw`INSERT INTO "CommunityUnitHomeDetail" ("unitId", "detailKey", "answerKey", "updatedByUserId", "updatedAt")
        VALUES (${unitId}, ${detailKey}, ${answers[detailKey]}, ${userId}, CURRENT_TIMESTAMP)
        ON CONFLICT ("unitId", "detailKey") DO UPDATE SET "answerKey" = EXCLUDED."answerKey", "updatedByUserId" = EXCLUDED."updatedByUserId", "updatedAt" = CURRENT_TIMESTAMP`;
    }
    return withBilling(tx, await load(tx, userId, requestId));
  });
  await sendServiceNotices({ payerUserId: userId });
  return result;
}

/**
 * Cancel any time, at once (owner decision). Nothing is charged by cancelling.
 * The database stops monthly billing and cancels visits from today on, except
 * one already started; completed visits are still billed at month end.
 */
export async function cancelServiceEnrollment(userId: string, requestId: string) {
  await authorize(db, userId, requestId);
  const result = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "ServiceAgreement" WHERE "requestId" = ${requestId} FOR UPDATE`;
    const loaded = await load(tx, userId, requestId);
    if (!loaded.mine) throw new HoaWorkflowError("Your home has not joined this service.", 409);
    if (loaded.mine.payerUserId !== userId) throw new HoaWorkflowError("Only the resident who joined can cancel.", 403);
    await tx.serviceTemplateEnrollment.update({ where: { id: loaded.mine.id }, data: { status: "cancelled", cancelledAt: new Date() } });
    return withBilling(tx, await load(tx, userId, requestId));
  });
  await sendServiceNotices({ payerUserId: userId });
  return result;
}
