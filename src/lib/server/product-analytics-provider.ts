import "server-only";
import { db } from "@/lib/server/db";
import { providerVerificationSelect, providerVerificationState } from "@/lib/provider-verification";
import { analyticsConfig, captureProductEvent } from "@/lib/server/product-analytics";

/** Postcommit, best-effort milestone for the exact credential review just saved.
 * Never attribute an administrator's consent or export private credential facts. */
export async function captureProviderVerified(userId: string, expectedUpdatedAt: Date): Promise<void> {
  if (!analyticsConfig()) return;
  try {
    const profile = await db.providerProfile.findUnique({
      where: { userId },
      select: { ...providerVerificationSelect, userId: true, updatedAt: true, user: { select: { role: true } } },
    });
    if (!profile || profile.userId !== userId || profile.user.role !== "provider" ||
        profile.updatedAt.getTime() !== expectedUpdatedAt.getTime() || !providerVerificationState(profile).verified) return;
    const licenseAt = profile.licenseVerifiedAt!;
    const insuranceAt = profile.insuranceVerifiedAt!;
    if (![licenseAt, insuranceAt].every(date => Number.isFinite(date.getTime()))) return;
    const occurredAt = new Date(Math.max(licenseAt.getTime(), insuranceAt.getTime()));
    await captureProductEvent({ userId, event: "provider_verified",
      eventId: `${profile.id}:${licenseAt.toISOString()}:${insuranceAt.toISOString()}`,
      occurredAt, properties: { role: "provider" } });
  } catch {
    console.warn("[analytics] optional provider verification capture failed");
  }
}
