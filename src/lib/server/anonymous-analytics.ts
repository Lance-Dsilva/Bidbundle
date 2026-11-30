import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";
import {
  analyticsConfig,
  productEventUuid,
} from "@/lib/server/product-analytics";
import {
  PUBLIC_REQUEST_STATUSES,
  publicSharingEnabled,
  validShareToken,
} from "@/lib/server/public-request-sharing";

export const ANONYMOUS_CONSENT_VERSION = "anonymous-v1";
export const ANONYMOUS_LINK_VERSION = "anonymous-link-v1";
export const ANONYMOUS_COOKIE = "bundleen_analytics_consent";
export const ANONYMOUS_TTL_SECONDS = 30 * 86400;
export const anonymousTokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const validAnonymousToken = (
  token: string | undefined,
): token is string => Boolean(token && /^[A-Za-z0-9_-]{43}$/.test(token));
type Tx = Prisma.TransactionClient;
export type AnonymousContext =
  | { kind: "request"; communityToken: string; requestToken: string }
  | { kind: "invitation"; invitationId: string };
const active = (
  row: {
    allowed: boolean;
    version: string;
    revokedAt: Date | null;
    expiresAt: Date;
  } | null,
  now = new Date(),
) =>
  Boolean(
    row?.allowed &&
      row.version === ANONYMOUS_CONSENT_VERSION &&
      !row.revokedAt &&
      row.expiresAt > now,
  );

/** Only explicit allow creates a bearer and a fresh epoch. Nothing is inferred from navigation. */
export async function grantAnonymousAnalytics() {
  if (!analyticsConfig()) return null;
  const token = randomBytes(32).toString("base64url");
  const [{ now: grantedAt }] = await db.$queryRaw<
    Array<{ now: Date }>
  >`SELECT date_trunc('milliseconds',clock_timestamp()) AS now`;
  await db.anonymousAnalyticsConsent.create({
    data: {
      id: randomUUID(),
      tokenHash: anonymousTokenHash(token),
      epoch: randomUUID(),
      version: ANONYMOUS_CONSENT_VERSION,
      grantedAt,
      expiresAt: new Date(grantedAt.getTime() + ANONYMOUS_TTL_SECONDS * 1000),
    },
  });
  return token;
}
export async function anonymousAnalyticsStatus(token: string | undefined) {
  if (!validAnonymousToken(token))
    return { allowed: false, linkable: false };
  const row = await db.anonymousAnalyticsConsent.findUnique({
    where: { tokenHash: anonymousTokenHash(token) },
  });
  return {
    allowed: active(row) && !row?.linkedUserId,
    linkable: active(row) && !row?.linkedUserId,
  };
}

/** Server resolves live public capabilities, never accepts an event name, time or properties. */
export async function observeAnonymousAnalytics(
  token: string | undefined,
  context: AnonymousContext,
) {
  if (!analyticsConfig() || !validAnonymousToken(token)) return;
  await db.$transaction(async (tx) => {
    const hash = anonymousTokenHash(token);
    await tx.$queryRaw`SELECT id FROM "AnonymousAnalyticsConsent" WHERE "tokenHash"=${hash} FOR UPDATE`;
    const source = await tx.anonymousAnalyticsConsent.findUnique({
      where: { tokenHash: hash },
    });
    const [{ now: occurredAt }] = await tx.$queryRaw<
      Array<{ now: Date }>
    >`SELECT date_trunc('milliseconds',clock_timestamp()) AS now`;
    if (!active(source, occurredAt) || !source || source.linkedUserId) return;
    if (
      (await tx.anonymousAnalyticsEvent.count({
        where: { consentId: source.id },
      })) >= 100
    )
      return;
    let communityId: string,
      requestId: string | null = null,
      invitationId: string | null = null;
    if (context.kind === "request") {
      if (
        !publicSharingEnabled() ||
        !validShareToken(context.communityToken) ||
        !validShareToken(context.requestToken)
      )
        return;
      const share = await tx.requestPublicShare.findFirst({
        where: {
          token: context.requestToken,
          enabled: true,
          request: {
            kind: "optional_group",
            status: { in: [...PUBLIC_REQUEST_STATUSES] },
            community: {
              status: "active",
              type: "hoa",
              publicShare: { token: context.communityToken },
            },
          },
        },
        select: { requestId: true, request: { select: { communityId: true } } },
      });
      if (!share) return;
      communityId = share.request.communityId;
      requestId = share.requestId;
    } else {
      const invite = await tx.communityInvitation.findFirst({
        where: {
          id: context.invitationId,
          role: "homeowner",
          status: "pending",
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: occurredAt } }],
          community: { status: "active", type: "hoa" },
        },
        select: { id: true, communityId: true },
      });
      if (!invite) return;
      communityId = invite.communityId;
      invitationId = invite.id;
    }
    const event =
      context.kind === "request" ? "request_viewed" : "invite_opened";
    // One observation per context/epoch; duplicate visibility never changes the original time.
    const id = productEventUuid({
      userId: source.id,
      event,
      eventId: requestId ?? invitationId!,
    });
    if (
      await tx.anonymousAnalyticsEvent.findUnique({
        where: { id },
        select: { id: true },
      })
    )
      return;
    await tx.anonymousAnalyticsEvent.create({
      data: {
        id,
        consentId: source.id,
        consentEpoch: source.epoch,
        event,
        communityId,
        requestId,
        invitationId,
        occurredAt,
      },
    });
  });
}

async function lockAccount(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
  await tx.$queryRaw`SELECT "userId" FROM "ProductAnalyticsConsent" WHERE "userId"=${userId} FOR UPDATE`;
}
/** Separate, explicit sharing action after authentication. Never called by sign-in or ordinary consent. */
export async function linkAnonymousAnalytics(
  token: string | undefined,
  userId: string,
  verifiedEmail: string,
): Promise<boolean> {
  if (!analyticsConfig() || !validAnonymousToken(token)) return false;
  return db.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    const account = await tx.productAnalyticsConsent.findUnique({
      where: { userId },
    });
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { role: true, email: true },
    });
    if (
      !account?.allowed ||
      account.version !== ANALYTICS_CONSENT_VERSION ||
      user?.role !== "homeowner" ||
      user.email.trim().toLowerCase() !== verifiedEmail.trim().toLowerCase()
    )
      return false;
    const hash = anonymousTokenHash(token);
    await tx.$queryRaw`SELECT id FROM "AnonymousAnalyticsConsent" WHERE "tokenHash"=${hash} FOR UPDATE`;
    const source = await tx.anonymousAnalyticsConsent.findUnique({
      where: { tokenHash: hash },
    });
    const [{ now: linkedAt }] = await tx.$queryRaw<
      Array<{ now: Date }>
    >`SELECT date_trunc('milliseconds',clock_timestamp()) AS now`;
    if (!active(source, linkedAt) || !source || linkedAt < account.grantedAt)
      return false;
    // Retry does not relink, recopy, refresh expiry or switch account/epoch.
    if (source.linkedUserId)
      return (
        source.linkedUserId === userId &&
        source.linkedAccountEpoch === account.epoch
      );
    const observations = await tx.anonymousAnalyticsEvent.findMany({
      where: {
        consentId: source.id,
        consentEpoch: source.epoch,
        occurredAt: { gte: source.grantedAt, lte: linkedAt },
      },
      orderBy: { id: "asc" },
      take: 100,
    });
    await tx.anonymousAnalyticsConsent.update({
      where: { id: source.id },
      data: {
        linkedUserId: userId,
        linkedAccountEpoch: account.epoch,
        linkedAt,
        linkVersion: ANONYMOUS_LINK_VERSION,
      },
    });
    for (const observation of observations) {
      // An invitation bearer alone cannot identify the intended resident. Link only
      // after verified primary email matches its durable recipient, including accepted invitations.
      if (observation.invitationId) {
        const invite = await tx.communityInvitation.findUnique({
          where: { id: observation.invitationId },
          select: {
            email: true,
            communityId: true,
            role: true,
            revokedAt: true,
          },
        });
        if (
          !invite ||
          invite.role !== "homeowner" ||
          invite.revokedAt ||
          invite.communityId !== observation.communityId ||
          invite.email.trim().toLowerCase() !==
            verifiedEmail.trim().toLowerCase()
        )
          continue;
      }
      const event = observation.event as "invite_opened" | "request_viewed";
      const id = productEventUuid({
        userId,
        event,
        eventId: `anonymous:${observation.id}`,
      });
      await tx.productAnalyticsEvent.create({
        data: {
          id,
          userId,
          event,
          consentEpoch: account.epoch,
          occurredAt: observation.occurredAt,
          originAnonymousEventId: observation.id,
          properties: {
            communityId: observation.communityId,
            ...(observation.requestId
              ? { requestId: observation.requestId }
              : {}),
            role: "homeowner",
          },
        },
      });
    }
    return true;
  });
}

/** Lock order: user -> account consent -> anonymous consent -> destination events.
 * A token-only withdrawal reads ownership before locking and retries if a link raced it.
 * It never holds a source lock while waiting for an account lock. */
export async function withdrawAnonymousAnalytics(
  token: string | undefined,
): Promise<void> {
  if (!validAnonymousToken(token)) return;
  const hash = anonymousTokenHash(token);
  for (let attempt = 0; attempt < 3; attempt++) {
    const owner = await db.anonymousAnalyticsConsent.findUnique({
      where: { tokenHash: hash },
      select: { linkedUserId: true },
    });
    if (!owner) return;
    const done = await db.$transaction(async (tx) => {
      if (owner.linkedUserId) await lockAccount(tx, owner.linkedUserId);
      await tx.$queryRaw`SELECT id FROM "AnonymousAnalyticsConsent" WHERE "tokenHash"=${hash} FOR UPDATE`;
      const source = await tx.anonymousAnalyticsConsent.findUnique({
        where: { tokenHash: hash },
      });
      if (!source) return true;
      if (source.linkedUserId !== owner.linkedUserId) return false;
      await tx.anonymousAnalyticsConsent.update({
        where: { id: source.id },
        data: { allowed: false, revokedAt: source.revokedAt ?? new Date() },
      });
      await tx.productAnalyticsEvent.deleteMany({
        where: { originAnonymousEvent: { consentId: source.id } },
      });
      await tx.anonymousAnalyticsEvent.deleteMany({
        where: { consentId: source.id },
      });
      return true;
    });
    if (done) return;
  }
  throw new Error(
    "Analytics preference changed concurrently; retry withdrawal.",
  );
}
/** Linked browser consent remains revocable from account preferences after the cookie is consumed. */
export async function withdrawLinkedAnonymousAnalytics(userId: string) {
  await db.$transaction(async (tx) => {
    await lockAccount(tx, userId);
    await tx.$queryRaw`SELECT id FROM "AnonymousAnalyticsConsent" WHERE "linkedUserId"=${userId} ORDER BY id FOR UPDATE`;
    await tx.anonymousAnalyticsConsent.updateMany({
      where: { linkedUserId: userId, allowed: true },
      data: { allowed: false, revokedAt: new Date() },
    });
    await tx.productAnalyticsEvent.deleteMany({
      where: { userId, originAnonymousEventId: { not: null } },
    });
    await tx.anonymousAnalyticsEvent.deleteMany({
      where: { consent: { linkedUserId: userId } },
    });
  });
}

/** Existing authenticated outbox worker runs this bounded cleanup even when
 * analytics export is disabled. Expiry immediately blocks all reads/exports;
 * physical removal follows at the next successful worker run. */
export async function purgeExpiredAnonymousAnalytics(limit = 100) {
  const now = new Date();
  const rows = await db.anonymousAnalyticsConsent.findMany({
    where: { expiresAt: { lte: now } },
    select: { id: true, linkedUserId: true },
    orderBy: { expiresAt: "asc" },
    take: Math.max(1, Math.min(100, Math.floor(limit) || 1)),
  });
  for (const row of rows)
    await db.$transaction(async (tx) => {
      if (row.linkedUserId) await lockAccount(tx, row.linkedUserId);
      await tx.$queryRaw`SELECT id FROM "AnonymousAnalyticsConsent" WHERE id=${row.id} FOR UPDATE`;
      const source = await tx.anonymousAnalyticsConsent.findUnique({
        where: { id: row.id },
      });
      if (!source || source.expiresAt > now) return;
      await tx.productAnalyticsEvent.deleteMany({
        where: { originAnonymousEvent: { consentId: source.id } },
      });
      await tx.anonymousAnalyticsEvent.deleteMany({
        where: { consentId: source.id },
      });
      await tx.anonymousAnalyticsConsent.delete({ where: { id: source.id } });
    });
  return rows.length;
}
