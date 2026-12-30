import { NEIGHBOR_INVITE_COOKIE, NEIGHBOR_INVITE_DAYS } from "@/lib/server/neighbor-invite-joins";
import { validReferralCode } from "@/lib/server/referral-credits";

export const runtime = "nodejs";

/**
 * "Sign in to join" from an invite link (#120): remembers the link, then opens
 * the resident's services. The code only counts the join; it grants nothing.
 */
export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const headers = new Headers({ Location: "/app/homeowner/community", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
  if (validReferralCode(code)) {
    headers.append("Set-Cookie", `${NEIGHBOR_INVITE_COOKIE}=${code}; Path=/; Max-Age=${NEIGHBOR_INVITE_DAYS * 86_400}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
  }
  return new Response(null, { status: 303, headers });
}
