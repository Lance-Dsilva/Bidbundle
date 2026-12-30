import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { addressRequestSchema, joinRequestSchema, MAX_ADDRESS_REQUEST_BODY_BYTES } from "@/lib/community-boundary";
import { AddressUnresolvedError } from "@/lib/server/address-verification";
import { submitAddressRequest, submitJoinRequest } from "@/lib/server/community-address-requests";
import { ADDRESS_REQUEST_UNAVAILABLE, guardAddressRequest } from "@/lib/server/community-interest-guard";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { readJsonBody, validationErrorResponse } from "@/lib/server/profile";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/** The signed-in account, if any. Only ever recorded, never trusted for access. */
async function sessionUserId(): Promise<string | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await db.user.findUnique({ where: { clerkUserId: userId }, select: { id: true } });
  return user?.id ?? null;
}

/** "Request to be added" to a community's address list (#143). */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const failure = await guardAddressRequest(request);
    if (failure) return noStore(NextResponse.json({ error: failure.error }, {
      status: failure.status,
      ...(failure.retryAfterSeconds !== undefined ? { headers: { "Retry-After": String(failure.retryAfterSeconds) } } : {}),
    }));
    const body = await readJsonBody(request, MAX_ADDRESS_REQUEST_BODY_BYTES);
    if (!body.ok) return noStore(body.response);
    // From a community's own sign-up page (#146): the community is known, and approval emails an invitation.
    if (body.value && typeof body.value === "object" && "communityToken" in body.value) {
      const join = joinRequestSchema.safeParse(body.value);
      if (!join.success) return noStore(validationErrorResponse(fieldErrors(join.error)));
      return noStore(NextResponse.json(await submitJoinRequest(join.data)));
    }
    const parsed = addressRequestSchema.safeParse(body.value);
    if (!parsed.success) return noStore(validationErrorResponse(fieldErrors(parsed.error)));
    return noStore(NextResponse.json(await submitAddressRequest(parsed.data, await sessionUserId())));
  } catch (error) {
    if (error instanceof HoaWorkflowError || error instanceof AddressUnresolvedError) {
      return noStore(NextResponse.json({ error: error.message }, { status: error.status }));
    }
    // Driver messages can contain the address. Do not log them.
    return noStore(NextResponse.json({ error: ADDRESS_REQUEST_UNAVAILABLE }, { status: 503 }));
  }
}
