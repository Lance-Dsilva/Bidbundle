import "server-only";
/**
 * A provider works only while covered. Bundleen's approved license and insurance
 * must be current on the day, and meet the HOA's own insurance requirements.
 * The award checks this once; this check applies it to every later visit, sign-up
 * and card, so recurring service stops when a document lapses and picks up again
 * as soon as a renewed one is approved.
 */
import type { Prisma } from "@/generated/prisma/client";
import { providerVerificationSelect, providerVerificationState, type VerificationProfile } from "@/lib/provider-verification";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { paperCounts } from "@/lib/signed-papers";

/** What a new HOA asks of its providers until the HOA or an administrator changes it. */
export const NEW_HOA_INSURANCE = { minimumInsuranceCoverageCents: 100_000_000, requiresAdditionalInsured: true } as const;

type Policy = { minimumInsuranceCoverageCents: number; requiresAdditionalInsured: boolean };

export function meetsInsurancePolicy(profile: Pick<VerificationProfile, "insuranceCoverageCents" | "insuranceAdditionalInsured">, policy: Policy) {
  return (profile.insuranceCoverageCents ?? -1) >= policy.minimumInsuranceCoverageCents && (!policy.requiresAdditionalInsured || Boolean(profile.insuranceAdditionalInsured));
}

export type CoverageLapse = "account" | "license" | "insurance" | "policy";
type Lapse = CoverageLapse | "workers_comp";

export function coverageLapse(profile: (VerificationProfile & { accountStatus: string }) | null | undefined, policy: Policy | null, now = new Date()): CoverageLapse | null {
  if (profile?.accountStatus !== "active") return "account";
  const state = providerVerificationState(profile, now);
  if (!state.license) return "license";
  if (!state.insurance) return "insurance";
  return policy && !meetsInsurancePolicy(profile, policy) ? "policy" : null;
}

const PROVIDER_MESSAGES: Record<Lapse, string> = {
  account: "Your provider account is not active, so visits are on hold.",
  license: "Your license is missing, expired or waiting for approval. Upload a current one to continue visits.",
  insurance: "Your insurance is missing, expired or waiting for approval. Upload a current certificate to continue visits.",
  policy: "Your insurance does not meet this HOA’s requirements. Upload a certificate that does to continue visits.",
  workers_comp: "Your workers’ compensation has ended. Email a current certificate to support@bundleen.com to continue visits.",
};

export async function agreementLapse(client: Pick<Prisma.TransactionClient, "serviceAgreement">, agreementId: string, now = new Date()): Promise<Lapse | null> {
  const row = await client.serviceAgreement.findUnique({
    where: { id: agreementId },
    select: {
      community: { select: { type: true, hoaProfile: { select: { minimumInsuranceCoverageCents: true, requiresAdditionalInsured: true } } } },
      provider: { select: { providerProfile: { select: { accountStatus: true, ...providerVerificationSelect } }, signedPapers: { where: { kind: "workers_comp", withdrawnAt: null }, select: { endsOn: true } } } },
    },
  });
  const lapse = coverageLapse(row?.provider.providerProfile, row?.community.type === "hoa" ? row.community.hoaProfile : null, now);
  if (lapse) return lapse;
  // Work outside standard services can start without a recorded policy. Once one is recorded, it has to stay current.
  const policies = row?.provider.signedPapers ?? [];
  return policies.length && !policies.some((paper) => paperCounts(paper, now)) ? "workers_comp" : null;
}

/** Before the provider plans or starts work. */
export async function assertProviderMayWork(client: Pick<Prisma.TransactionClient, "serviceAgreement">, agreementId: string) {
  const lapse = await agreementLapse(client, agreementId);
  if (lapse) throw new HoaWorkflowError(PROVIDER_MESSAGES[lapse], 409);
}

/** Before a resident joins or saves a card. Says nothing about the provider's documents. */
export async function assertServiceTakesResidents(client: Pick<Prisma.TransactionClient, "serviceAgreement">, agreementId: string) {
  if (await agreementLapse(client, agreementId)) throw new HoaWorkflowError("This service is on hold and can’t take new homes right now. Try again later.", 409);
}
