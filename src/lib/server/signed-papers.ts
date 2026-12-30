import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import type { NotificationIntent } from "@/lib/server/notifications";
import { addDays, dateKey, PAPER_KINDS, PAPERS, paperCounts, paperDate, type PaperKind, type SignedPaperView } from "@/lib/signed-papers";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a date.").refine((value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && dateKey(date) === value;
}, "Enter a real date.");

export const signedPaperSchema = z.strictObject({
  kind: z.enum(PAPER_KINDS),
  providerUserId: z.string().min(1).max(128).nullable().default(null),
  communityId: z.string().min(1).max(128).nullable().default(null),
  party: z.string().trim().min(1, "Enter a name.").max(200),
  startsOn: day,
  endsOn: day.nullable().default(null),
}).superRefine((value, context) => {
  const rule = PAPERS[value.kind];
  if (rule.forProvider !== Boolean(value.providerUserId)) context.addIssue({ code: "custom", path: ["providerUserId"], message: rule.forProvider ? "Choose a provider." : "This paper is not for a provider." });
  if (rule.forCommunity !== Boolean(value.communityId)) context.addIssue({ code: "custom", path: ["communityId"], message: rule.forCommunity ? "Choose an HOA." : "This paper is not for one HOA." });
  if (Boolean(rule.ends) !== Boolean(value.endsOn)) context.addIssue({ code: "custom", path: ["endsOn"], message: rule.ends ? "Enter the last day." : "This paper has no last day." });
  else if (value.endsOn && value.endsOn < value.startsOn) context.addIssue({ code: "custom", path: ["endsOn"], message: "The last day must be on or after the first day." });
  // Signed papers are recorded after the fact. A term or a policy may start later.
  if (!rule.ends && value.startsOn > addDays(dateKey(new Date()), 1)) context.addIssue({ code: "custom", path: ["startsOn"], message: "Enter the date it was signed." });
});

type Actor = { id: string; name: string | null; email: string; adminIsStaffAccount?: boolean };
function requireAdministrator(actor: Actor) {
  if (actor.adminIsStaffAccount) throw new HoaWorkflowError("Only an administrator can record signed papers.", 403);
}

/** The caller has checked the admin role. */
export async function recordSignedPaper(actor: Actor, input: z.infer<typeof signedPaperSchema>) {
  requireAdministrator(actor);
  const [provider, community] = await Promise.all([
    input.providerUserId ? db.providerProfile.findUnique({ where: { userId: input.providerUserId }, select: { id: true } }) : null,
    input.communityId ? db.community.findUnique({ where: { id: input.communityId }, select: { type: true } }) : null,
  ]);
  if (input.providerUserId && !provider) throw new HoaWorkflowError("Provider not found.", 404);
  if (input.communityId && community?.type !== "hoa") throw new HoaWorkflowError("HOA not found.", 404);
  const paper = await db.signedPaper.create({
    data: {
      id: randomUUID(), kind: input.kind, providerUserId: input.providerUserId, communityId: input.communityId, party: input.party,
      startsOn: new Date(`${input.startsOn}T00:00:00Z`), endsOn: input.endsOn ? new Date(`${input.endsOn}T00:00:00Z`) : null,
      recordedByUserId: actor.id, recordedByName: actor.name?.trim() || actor.email,
    },
    select: { id: true },
  });
  return paper.id;
}

/** For a record made by mistake. It stops counting at once, and stays in the database. */
export async function withdrawSignedPaper(actor: Actor, id: string) {
  requireAdministrator(actor);
  const { count } = await db.signedPaper.updateMany({ where: { id, withdrawnAt: null }, data: { withdrawnByUserId: actor.id, withdrawnAt: new Date() } });
  if (!count) throw new HoaWorkflowError("This record was already removed. Reload the page.", 404);
}

/** Newest first, with `current` on the ones that count today. */
export async function listSignedPapers(owner: { providerUserId: string } | { communityId: string }, now = new Date()): Promise<SignedPaperView[]> {
  const rows = await db.signedPaper.findMany({
    where: "providerUserId" in owner ? { ...owner, withdrawnAt: null } : { ...owner, kind: "hoa_agreement", withdrawnAt: null },
    orderBy: [{ recordedAt: "desc" }, { id: "asc" }], take: 200,
    select: { id: true, kind: true, communityId: true, community: { select: { name: true } }, party: true, startsOn: true, endsOn: true, recordedByName: true, recordedAt: true },
  });
  return rows.map((row) => ({
    id: row.id, kind: row.kind as PaperKind, communityId: row.communityId, community: row.community?.name ?? null, party: row.party,
    startsOn: dateKey(row.startsOn), endsOn: row.endsOn && dateKey(row.endsOn), recordedByName: row.recordedByName, recordedAt: row.recordedAt.toISOString(), current: paperCounts(row, now),
  }));
}

/** Everything the HOA agreement asks for before a provider takes orders there. The W-9 is only needed for payouts. */
export async function missingPapers(client: Pick<Prisma.TransactionClient, "signedPaper">, pairs: { providerUserId: string; communityId: string }[], now = new Date()): Promise<PaperKind[][]> {
  if (!pairs.length) return [];
  const rows = await client.signedPaper.findMany({
    where: { withdrawnAt: null, OR: [{ providerUserId: { in: pairs.map((pair) => pair.providerUserId) } }, { kind: "hoa_agreement", communityId: { in: pairs.map((pair) => pair.communityId) } }] },
    select: { kind: true, providerUserId: true, communityId: true, endsOn: true },
  });
  return pairs.map((pair) => (["hoa_agreement", "provider_agreement", "hoa_promise", "workers_comp"] as const).filter((kind) => !rows.some((row) =>
    row.kind === kind && paperCounts(row, now) && (!PAPERS[kind].forProvider || row.providerUserId === pair.providerUserId) && (!PAPERS[kind].forCommunity || row.communityId === pair.communityId))));
}

export async function assertPapersSigned(client: Pick<Prisma.TransactionClient, "signedPaper">, pair: { providerUserId: string; communityId: string }) {
  const [missing] = await missingPapers(client, [pair]);
  if (missing.length) throw new HoaWorkflowError(`Record these signed papers first: ${missing.map((kind) => PAPERS[kind].title).join(", ")}.`, 409);
}

/** The nearest mark that has passed: days left before the last day, or 0 once it is over. */
function mark(endsOn: Date, marks: number[], now: Date) {
  const left = Math.round((Date.parse(dateKey(endsOn)) - Date.parse(dateKey(now))) / 86_400_000);
  return left < 0 ? 0 : marks.filter((value) => left <= value).sort((a, b) => a - b)[0] ?? null;
}

/** Daily. An HOA's term and a provider's workers' compensation end by date. Each reminder has one key, so it is sent once. */
export async function sweepSignedPapers(now = new Date()) {
  const today = dateKey(now);
  const rows = await db.signedPaper.findMany({
    where: { withdrawnAt: null, endsOn: { gte: new Date(`${addDays(today, -7)}T00:00:00Z`) }, kind: { in: ["hoa_agreement", "workers_comp"] } },
    orderBy: { endsOn: "asc" }, take: 500,
    select: { id: true, kind: true, endsOn: true, communityId: true, community: { select: { name: true, status: true } }, providerUserId: true, provider: { select: { email: true, fullName: true, providerProfile: { select: { companyName: true } } } } },
  });
  // A longer term or a renewed policy replaces the earlier one.
  const latest = new Map(rows.map((row) => [`${row.kind}:${row.communityId ?? row.providerUserId}`, row]));
  const due = [...latest.values()].flatMap((row) => {
    if (row.kind === "hoa_agreement" && row.community?.status !== "active") return [];
    const at = mark(row.endsOn!, row.kind === "hoa_agreement" ? [30, 15, 3] : [30, 7], now);
    return at === null ? [] : [{ row, at }];
  });
  if (!due.length) return 0;
  const admins = await db.user.findMany({ where: { role: "admin", adminAccess: { status: "active" } }, select: { id: true, email: true } });
  const intents = due.flatMap(({ row, at }): NotificationIntent[] => {
    const last = paperDate(dateKey(row.endsOn!)), over = at === 0, key = `signed-paper:${row.id}:${at}`;
    const notice = (person: { id: string; email: string }, title: string, body: string, linkPath: string): NotificationIntent => ({ userId: person.id, email: person.email, kind: "reminder", emailPolicy: "required", title, body, linkPath, dedupeKey: `${key}:${person.id}` });
    if (row.kind === "hoa_agreement") {
      const name = row.community!.name;
      return admins.map((admin) => notice(admin, over ? `The agreement with ${name} has ended` : `The agreement with ${name} ends ${last}`,
        over ? `The last day was ${last}. If the HOA signed an extension, record it. If not, tell its residents that the HOA no longer takes part, and that they may keep or cancel their own service.`
          : `It ends by itself on ${last}, unless both sides sign an extension. Ask the HOA’s representative now if they want to continue, because the board may need a meeting. Then record the new last day.`,
        `/app/admin/communities/${encodeURIComponent(row.communityId!)}`));
    }
    const company = row.provider!.providerProfile?.companyName?.trim() || row.provider!.fullName;
    return [
      notice({ id: row.providerUserId!, email: row.provider!.email }, over ? "Your workers’ compensation has ended" : `Your workers’ compensation ends ${last}`,
        over ? `Our record of your workers’ compensation ended on ${last}. Your visits are on hold. Email a current certificate to support@bundleen.com to continue.` : `Email your renewed certificate to support@bundleen.com before ${last}, so your visits continue without a break.`, "/app/provider/dashboard"),
      ...admins.map((admin) => notice(admin, over ? `${company}’s workers’ compensation has ended` : `${company}’s workers’ compensation ends ${last}`,
        over ? "This provider’s visits are on hold until you record a current certificate." : "Ask for the renewed certificate and record it. Visits stop if it ends.", `/app/admin/providers/${encodeURIComponent(row.providerUserId!)}`)),
    ];
  });
  const { enqueueNotifications } = await import("@/lib/server/notifications");
  await enqueueNotifications(intents);
  return intents.length;
}
