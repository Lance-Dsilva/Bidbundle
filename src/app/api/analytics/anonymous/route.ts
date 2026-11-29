import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { analyticsConfig } from "@/lib/server/product-analytics";
import {
  ANONYMOUS_COOKIE,
  ANONYMOUS_TTL_SECONDS,
  anonymousTokenHash,
  anonymousAnalyticsStatus,
  grantAnonymousAnalytics,
  observeAnonymousAnalytics,
  withdrawAnonymousAnalytics,
} from "@/lib/server/anonymous-analytics";
import {
  guardHoaMutation,
  guardFailureResponse,
} from "@/lib/server/auth-guard";
import { readJsonBody } from "@/lib/server/profile";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const token = z.string().regex(/^[A-Za-z0-9_-]{32}$/);
const context = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("request"),
      communityToken: token,
      requestToken: token,
    })
    .strict(),
  z
    .object({
      kind: z.literal("invitation"),
      invitationId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
    })
    .strict(),
]);
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("allow") }).strict(),
  z.object({ action: z.literal("withdraw") }).strict(),
  z.object({ action: z.literal("observe"), context }).strict(),
]);
export async function GET() {
  try {
    return NextResponse.json(
      {
        enabled: Boolean(analyticsConfig()),
        ...(await anonymousAnalyticsStatus(
          (await cookies()).get(ANONYMOUS_COOKIE)?.value,
        )),
      },
      { headers },
    );
  } catch {
    return NextResponse.json(
      { enabled: false, allowed: false, linkable: false },
      { headers },
    );
  }
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new NextResponse(null, { status: 403, headers });
  const body = await readJsonBody(request, 1024);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return new NextResponse(null, { status: 400, headers });
  const jar = await cookies();
  const prior = jar.get(ANONYMOUS_COOKIE)?.value;
  // Independent operational abuse limiter; never shares a resident mutation budget.
  const identifier = anonymousTokenHash(
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown",
  );
  const failure = await guardHoaMutation(`analytics-anonymous:${identifier}`);
  if (failure) return guardFailureResponse(failure);
  try {
    const response = NextResponse.json({ ok: true }, { headers });
    if (parsed.data.action === "withdraw") {
      await withdrawAnonymousAnalytics(prior);
      response.cookies.set(ANONYMOUS_COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      return response;
    }
    if (!analyticsConfig())
      return new NextResponse(null, { status: 204, headers });
    if ((await auth()).userId)
      return new NextResponse(null, { status: 409, headers });
    if (parsed.data.action === "allow") {
      // A fresh explicit grant cannot revive or leave a previously linked source active.
      await withdrawAnonymousAnalytics(prior);
      const value = await grantAnonymousAnalytics();
      if (value)
        response.cookies.set(ANONYMOUS_COOKIE, value, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: ANONYMOUS_TTL_SECONDS,
        });
    } else await observeAnonymousAnalytics(prior, parsed.data.context);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Analytics preference is temporarily unavailable." },
      { status: 503, headers },
    );
  }
}
