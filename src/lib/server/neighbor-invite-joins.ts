import "server-only";
/** Which homes joined from a neighbor's invite link (#120). A code only counts a join; it never grants access. */
import type { Prisma } from "@/generated/prisma/client";
import { validReferralCode } from "@/lib/server/referral-credits";

/** Remembers the link while an invited neighbor signs in or creates an account. */
export const NEIGHBOR_INVITE_COOKIE = "bundleen_neighbor_invite";
export const NEIGHBOR_INVITE_DAYS = 30;

export function inviteCodeFrom(request: Request): string | undefined {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === NEIGHBOR_INVITE_COOKIE && value && validReferralCode(value)) return value;
  }
}

/** Call inside the transaction that joins the home. A code for another service, or from the same home, counts nothing. */
export async function recordInviteJoin(tx: Prisma.TransactionClient, join: { code?: string | null; userId: string; requestId: string; unitId: string }) {
  if (!join.code || !validReferralCode(join.code)) return;
  const link = await tx.neighborReferralLink.findUnique({ where: { code: join.code } });
  if (!link || link.requestId !== join.requestId || link.referrerUserId === join.userId || link.referrerUnitId === join.unitId) return;
  // A home counts once per service, for the first link it joined from.
  await tx.neighborInviteJoin.createMany({ data: [{ requestId: join.requestId, joinedUnitId: join.unitId, linkCode: link.code }], skipDuplicates: true });
}
