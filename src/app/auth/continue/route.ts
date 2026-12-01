import { NextResponse } from "next/server";

import { resolveContinueDestination } from "@/lib/server/auth-continue";

// Per-user and writes on first admin sign-in: must never be cached.
export const dynamic = "force-dynamic";

/**
 * Post-sign-in hand-off. A route handler (not a page) so the redirect is a
 * plain HTTP 307 rather than an RSC redirect, which crashed the client router
 * mid soft-navigation (React #310, issue #104).
 */
export async function GET(request: Request) {
  const destination = await resolveContinueDestination();
  return NextResponse.redirect(new URL(destination, request.url), 307);
}
