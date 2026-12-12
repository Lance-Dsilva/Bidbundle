import { requireStripeRecordMode } from "@/lib/server/stripe-provenance";
import { requireSandboxStripeStorage } from "@/lib/server/stripe-storage-guard";
import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { feeConfigFromTerms } from "@/lib/fee-on-top-amounts";
/**
 * Read the original capped authorization, never manufacture exact-price consent.
 * New charges need v2 terms and use the fee settings saved in them, never the
 * current setting. Pre-#137 v1 consents are accepted only to finish a payment
 * row that already exists (its amounts are frozen); they cannot start one.
 */
export async function readEnrollmentAuthorization(tx: Prisma.TransactionClient, agreementId: string, payerUserId: string, unitId: string, { existingPayment = false } = {}) {
  requireSandboxStripeStorage();
  const authorization = await tx.agreementBillingAuthorization.findUnique({ where: { agreementId_unitId: { agreementId, unitId } } });
    if (authorization) requireStripeRecordMode(authorization);
  if (!authorization) return null;
  await tx.$queryRaw`SELECT "id" FROM "EnrollmentBillingConsent" WHERE "id"=${authorization.enrollmentConsentId} FOR SHARE`;
  const consent = await tx.enrollmentBillingConsent.findUnique({ where: { id: authorization.enrollmentConsentId }, include: { card: true } });
    if (consent) requireStripeRecordMode(consent);
  const agreement = await tx.serviceAgreement.findUnique({ where: { id: agreementId } });
  if (!consent?.card || consent.revokedAt || (!feeConfigFromTerms(consent.termsVersion, "capped-completed-visit-v2") && !(existingPayment && consent.termsVersion === "capped-completed-visit-v1")) || authorization.payerUserId !== payerUserId ||
      consent.payerUserId !== payerUserId || consent.unitId !== unitId || consent.providerUserId !== agreement?.providerUserId ||
      consent.requestId !== agreement.requestId || consent.currency !== agreement.currency || authorization.authorizedTotalCents !== agreement.perHomeCents ||
      authorization.authorizedTotalCents > consent.maximumCents) throw new HoaWorkflowError("Enrollment authorization requires billing review.", 409);
  return { feeConfig: feeConfigFromTerms(consent.termsVersion, "capped-completed-visit-v2"), maximumCents: consent.maximumCents, id: authorization.id, termsToken: consent.termsToken, acceptedAt: consent.acceptedAt, card: consent.card };
}
