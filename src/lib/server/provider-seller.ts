import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export type Seller = { name: string; license: string };
type Provider = { fullName: string; providerProfile: { companyName: string | null; licenseNumber: string | null; licenseState: string | null } | null };

/** The provider as residents see it named: the seller of the service (#146). */
export function providerSeller({ fullName, providerProfile: profile }: Provider): Seller {
  return {
    name: profile?.companyName?.trim() || fullName,
    license: profile?.licenseNumber ? `license ${profile.licenseNumber}${profile.licenseState ? ` (${profile.licenseState})` : ""}` : "no license required for this work",
  };
}

/** The seller each monthly charge is for: the one the resident accepted, else the provider's name. */
export async function chargeSellers(client: Pick<Prisma.TransactionClient, "recurringSubscription" | "serviceTemplateEnrollment" | "user">, charges: Array<{ id: string; subscriptionId: string; providerUserId: string }>) {
  const subscriptions = await client.recurringSubscription.findMany({ where: { id: { in: charges.map((row) => row.subscriptionId) } }, select: { id: true, enrollmentId: true } });
  const enrollments = await client.serviceTemplateEnrollment.findMany({ where: { id: { in: subscriptions.flatMap((row) => row.enrollmentId ?? []) } }, select: { id: true, sellerName: true } });
  const providers = await client.user.findMany({ where: { id: { in: charges.map((row) => row.providerUserId) } }, select: { id: true, fullName: true, providerProfile: { select: { companyName: true, licenseNumber: true, licenseState: true } } } });
  return new Map(charges.map((charge) => {
    const enrollmentId = subscriptions.find((row) => row.id === charge.subscriptionId)?.enrollmentId;
    const provider = providers.find((row) => row.id === charge.providerUserId);
    return [charge.id, enrollments.find((row) => row.id === enrollmentId)?.sellerName ?? (provider ? providerSeller(provider).name : "your provider")];
  }));
}
