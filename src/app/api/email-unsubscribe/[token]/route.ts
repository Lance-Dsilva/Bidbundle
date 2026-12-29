import { NextResponse } from "next/server";

import { unsubscribeFromEmail } from "@/lib/server/email-opt-out";
import { vendorHandler } from "@/lib/server/vendor-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ token: string }> };

/** Mail apps send this POST from their own site (RFC 8058), so the token is the only proof. */
export const POST = vendorHandler("email unsubscribe", async (_request: Request, context: Context) => {
  await unsubscribeFromEmail((await context.params).token);
  return NextResponse.json({ unsubscribed: true });
}, true);

/** Link scanners open links, so opening this one changes nothing. It leads to the page with the button. */
export const GET = vendorHandler("email unsubscribe page", async (request: Request, context: Context) =>
  NextResponse.redirect(new URL(`/email-unsubscribe/${encodeURIComponent((await context.params).token)}`, request.url)));
