import { stripeMode } from "@/lib/server/stripe-mode";
import { requireStripeRecordMode } from "@/lib/server/stripe-provenance";
import { customerField } from "@/lib/server/stripe-provenance";
import { requireSandboxStripeStorage } from "@/lib/server/stripe-storage-guard";
import "server-only";

import { createHash } from "node:crypto";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { bundleenFeeCents, type FeeConfig } from "@/lib/resident-price";
import { feeConfigFromTerms, feeTermsFingerprint } from "@/lib/fee-on-top-amounts";
import { chargeFeeConfig } from "@/lib/server/charge-fee-config";

/**
 * v2 (#137): amounts shown include Bundleen's fee. The fee settings are saved in
 * the stored version, and charges use those saved settings, so a later fee
 * change applies only to consents accepted after it.
 */
export function visitConsentTermsVersion(config: FeeConfig) {
  return `completed-visit-charge-v2;${feeTermsFingerprint(config)}`;
}
/** The fee settings a stored visit consent was accepted under, or null for pre-#137 terms. */
export function visitConsentFeeConfig(termsVersion: string) {
  return feeConfigFromTerms(termsVersion, "completed-visit-charge-v2");
}
const TERMS = "If I add a card for this service, I authorize Bundleen to charge that card the amount shown for each visit, which includes the provider's price and Bundleen's fee, after that visit is completed.";

async function readBillingOffer(
  client: Prisma.TransactionClient,
  payerUserId: string,
  agreementId: string,
) {
  const agreement = await client.serviceAgreement.findFirst({
    where: {
      id: agreementId,
      status: "active",
      request: { kind: "optional_group" },
      community: { type: "hoa", status: "active" },
    },
    select: { stripeMode: true, currency: true, communityId: true },
  });
  if (agreement) requireStripeRecordMode(agreement);
  if (!agreement) throw new HoaWorkflowError("No billing offer is available.", 404);

  const membership = await client.communityMembership.findFirst({
    where: { userId: payerUserId, communityId: agreement.communityId, status: "active" },
    select: { id: true, unitId: true },
  });
  if (!membership?.unitId) throw new HoaWorkflowError("No billing offer is available.", 404);

  const unitId = membership.unitId;
  const visits = await client.serviceVisit.findMany({
    where: { unitId, occurrence: { agreementId } },
    select: {
      id: true,
      allocatedVisitCents: true,
      billingPayerUserId: true,
      completedAt: true,
      occurrence: { select: { sequence: true } },
    },
    orderBy: { occurrence: { sequence: "asc" } },
  });
  if (visits.length === 0 || visits.some(
    (visit) => visit.allocatedVisitCents === null || visit.billingPayerUserId !== payerUserId,
  )) {
    throw new HoaWorkflowError("No billing offer is available.", 404);
  }

  const consent = await client.visitBillingConsent.findUnique({
    where: { agreementId_payerUserId_unitId: { agreementId, payerUserId, unitId } },
    select: { stripeMode: true, termsToken: true, termsVersion: true, acceptedAt: true },
  });
    if (consent) requireStripeRecordMode(consent);
  // An accepted consent keeps the fee settings it was accepted under; only new
  // offers use the current settings.
  const feeConfig = (consent && visitConsentFeeConfig(consent.termsVersion)) ?? chargeFeeConfig();
  const TERMS_VERSION = visitConsentTermsVersion(feeConfig);
  const prices = visits.map((visit) => {
    const providerCents = visit.allocatedVisitCents!;
    const feeCents = bundleenFeeCents(providerCents, feeConfig);
    return { id: visit.id, visitNumber: visit.occurrence.sequence, providerCents, feeCents, amountCents: providerCents + feeCents };
  });
  const termsToken = createHash("sha256")
    .update(JSON.stringify([...(stripeMode() === "live" ? ["live"] : []), TERMS_VERSION, TERMS, agreementId, payerUserId, unitId, agreement.currency, prices]))
    .digest("hex");

  return {
    termsVersion: TERMS_VERSION,
    unitId,
    membershipId: membership.id,
    alreadyCompleted: visits.some((visit) => visit.completedAt !== null),
    consent,
    offer: {
      termsToken,
      currency: agreement.currency,
      totalCents: prices.reduce((sum, visit) => sum + visit.amountCents, 0),
      visits: prices.map(({ visitNumber, providerCents, feeCents, amountCents }) => ({ visitNumber, providerCents, feeCents, amountCents })),
      terms: TERMS,
      acceptedAt: consent?.termsToken === termsToken && consent.termsVersion === TERMS_VERSION
        ? consent.acceptedAt.toISOString() : null,
    },
  };
}

export async function getVisitBillingOffer(payerUserId: string, agreementId: string) {
  requireSandboxStripeStorage();
  return (await readBillingOffer(db, payerUserId, agreementId)).offer;
}

export async function acceptVisitBillingOffer(
  payerUserId: string,
  agreementId: string,
  termsToken: string,
) {
  requireSandboxStripeStorage();
  return db.$transaction(async (tx) => {
    const prepared = await readBillingOffer(tx, payerUserId, agreementId);
    // Completion also locks the visit before it reads the agreement. Take the
    // same locks first, then re-read the current status and residency.
    await tx.$queryRaw`
      SELECT visit."id" FROM "ServiceVisit" visit
      JOIN "ServiceOccurrence" occurrence ON occurrence."id" = visit."occurrenceId"
      WHERE occurrence."agreementId" = ${agreementId} AND visit."unitId" = ${prepared.unitId}
      ORDER BY visit."id" FOR UPDATE OF visit
    `;
    await tx.$queryRaw`
      SELECT membership."id" FROM "CommunityMembership" membership
      JOIN "Community" community ON community."id" = membership."communityId"
      JOIN "ServiceAgreement" agreement ON agreement."communityId" = community."id"
      WHERE membership."id" = ${prepared.membershipId} AND agreement."id" = ${agreementId}
      FOR SHARE OF agreement, community, membership
    `;
    const snapshot = await readBillingOffer(tx, payerUserId, agreementId);
    if (snapshot.membershipId !== prepared.membershipId || snapshot.unitId !== prepared.unitId ||
        snapshot.offer.termsToken !== termsToken ||
        (snapshot.consent && (snapshot.consent.termsToken !== termsToken ||
          snapshot.consent.termsVersion !== snapshot.termsVersion))) {
      throw new HoaWorkflowError("The billing offer has changed. Review the current prices before accepting.", 409);
    }
    if (snapshot.consent) return snapshot.offer;

    if (snapshot.alreadyCompleted) {
      throw new HoaWorkflowError("The service has already started. Contact support before accepting payment terms.", 409);
    }

    const { unitId } = snapshot;
    // CURRENT_TIMESTAMP would report when the transaction began, possibly
    // before the locks were granted. Capture the server's time after the checks.
    const [{ now }] = await tx.$queryRaw<Array<{ now: Date }>>`SELECT clock_timestamp() AS now`;
    await tx.visitBillingConsent.createMany({
      data: { agreementId, payerUserId, unitId, termsToken, termsVersion: snapshot.termsVersion, acceptedAt: now },
      skipDuplicates: true,
    });
    const consent = await tx.visitBillingConsent.findUniqueOrThrow({
      where: { agreementId_payerUserId_unitId: { agreementId, payerUserId, unitId } },
      select: { stripeMode: true, termsToken: true, termsVersion: true, acceptedAt: true },
    });
    if (consent) requireStripeRecordMode(consent);
    if (consent.termsToken !== termsToken || consent.termsVersion !== snapshot.termsVersion) {
      throw new HoaWorkflowError("The billing offer has changed. Review the current prices before accepting.", 409);
    }
    return { ...snapshot.offer, acceptedAt: consent.acceptedAt.toISOString() };
  });
}

/** Persist a verified sandbox reference only while its exact consent and payer remain current. */
export async function saveVerifiedStripeTestCard(
  payerUserId: string,
  agreementId: string,
  expected: { termsToken: string; acceptedAt: string },
  card: { customerId: string; paymentMethodId: string; setupIntentId: string; brand: string; last4: string },
) {
  requireSandboxStripeStorage();
  return db.$transaction(async (tx) => {
    const prepared = await readBillingOffer(tx, payerUserId, agreementId);
    await tx.$queryRaw`
      SELECT membership."id" FROM "CommunityMembership" membership
      JOIN "Community" community ON community."id" = membership."communityId"
      JOIN "ServiceAgreement" agreement ON agreement."communityId" = community."id"
      WHERE membership."id" = ${prepared.membershipId} AND agreement."id" = ${agreementId}
      FOR SHARE OF agreement, community, membership
    `;
    await tx.$queryRaw`
      SELECT "agreementId" FROM "VisitBillingConsent"
      WHERE "agreementId" = ${agreementId} AND "payerUserId" = ${payerUserId} AND "unitId" = ${prepared.unitId}
      FOR UPDATE
    `;
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${payerUserId} FOR SHARE`;
    const current = await readBillingOffer(tx, payerUserId, agreementId);
    const payer = await tx.user.findUnique({ where: { id: payerUserId }, select: { stripeTestCustomerId: true, stripeLiveCustomerId: true } });
    if (current.unitId !== prepared.unitId || current.membershipId !== prepared.membershipId ||
        current.offer.termsToken !== expected.termsToken || current.offer.acceptedAt !== expected.acceptedAt ||
        payer?.[customerField()] !== card.customerId) {
      throw new HoaWorkflowError("The billing offer has changed. Review the current prices before adding a card.", 409);
    }
    const key = { agreementId, payerUserId, unitId: current.unitId };
    const existing = await tx.stripeTestCard.findUnique({ where: { agreementId_payerUserId_unitId: key } });
    if (existing) requireStripeRecordMode(existing);
    if (existing?.setupIntentId === card.setupIntentId && existing.customerId === card.customerId && existing.paymentMethodId === card.paymentMethodId) return;
    await tx.stripeTestCard.upsert({
      where: { agreementId_payerUserId_unitId: key },
      create: { ...key, ...card },
      update: { ...card, verifiedAt: new Date() },
    });
  });
}
