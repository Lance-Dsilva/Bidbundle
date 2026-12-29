import "server-only";

import type { EmailMessage } from "@/lib/server/email";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";

/**
 * Unsubscribe links in emails a resident may turn off (#139). The link holds a
 * random token of the resident's own profile, so it needs no sign-in and can do
 * one thing only: turn the "Email" preference off.
 */

/** The unsubscribe link for this person, "stopped" once they opted out, or null when they have no such setting. */
export async function emailOptOut(userId: string, appUrl: (path: string) => string): Promise<EmailMessage["unsubscribe"] | "stopped" | null> {
  const profile = await db.homeownerProfile.findFirst({
    where: { userId, user: { role: "homeowner" } },
    select: { notifyEmail: true, emailUnsubscribeToken: true },
  });
  if (!profile) return null;
  if (!profile.notifyEmail) return "stopped";
  const page = appUrl(`/email-unsubscribe/${profile.emailUnsubscribeToken}`);
  const oneClick = appUrl(`/api/email-unsubscribe/${profile.emailUnsubscribeToken}`);
  return page.startsWith("http") ? { page, oneClick } : null;
}

export async function unsubscribeFromEmail(token: string): Promise<void> {
  const changed = /^[0-9a-f-]{36}$/.test(token)
    ? await db.homeownerProfile.updateMany({ where: { emailUnsubscribeToken: token }, data: { notifyEmail: false } })
    : { count: 0 };
  if (changed.count === 0) throw new HoaWorkflowError("This unsubscribe link does not work. You can turn emails off in your profile.", 404);
}
