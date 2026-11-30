import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentUser } from "@clerk/nextjs/server";
import { z } from "zod";
import { authorizeRequest } from "@/lib/server/auth";
import {
  guardHoaMutation,
  guardFailureResponse,
} from "@/lib/server/auth-guard";
import { readJsonBody } from "@/lib/server/profile";
import {
  ANONYMOUS_COOKIE,
  linkAnonymousAnalytics,
  withdrawLinkedAnonymousAnalytics,
} from "@/lib/server/anonymous-analytics";
export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const schema = z
  .object({
    action: z.enum(["link-browser-activity", "withdraw-linked-activity"]),
  })
  .strict();
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new NextResponse(null, { status: 403, headers });
  const gate = await authorizeRequest();
  if (!gate.ok) return gate.response;
  const failure = await guardHoaMutation(`analytics-link:${gate.user.id}`);
  if (failure) return guardFailureResponse(failure);
  const body = await readJsonBody(request, 1024);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return new NextResponse(null, { status: 400, headers });
  try {
    if (parsed.data.action === "withdraw-linked-activity") {
      await withdrawLinkedAnonymousAnalytics(gate.user.id);
      return NextResponse.json({ ok: true }, { headers });
    }
    if (gate.user.role !== "homeowner")
      return new NextResponse(null, { status: 403, headers });
    const clerk = await currentUser();
    const email = clerk?.emailAddresses.find(
      (e) => e.id === clerk.primaryEmailAddressId,
    );
    if (
      clerk?.id !== gate.user.clerkUserId ||
      email?.verification?.status !== "verified"
    )
      return new NextResponse(null, { status: 403, headers });
    const token = (await cookies()).get(ANONYMOUS_COOKIE)?.value;
    if (
      !(await linkAnonymousAnalytics(token, gate.user.id, email.emailAddress))
    )
      return NextResponse.json(
        {
          error:
            "Allow account analytics first and use an unexpired browser consent.",
        },
        { status: 409, headers },
      );
    const response = NextResponse.json({ ok: true }, { headers });
    response.cookies.set(ANONYMOUS_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to update linked analytics." },
      { status: 503, headers },
    );
  }
}
