import { NextResponse } from "next/server";

import { guardServiceInterest, SERVICE_INTEREST_UNAVAILABLE } from "@/lib/server/community-interest-guard";
import { readJsonBody, validationErrorResponse } from "@/lib/server/profile";
import { submitVisitorInterest } from "@/lib/server/service-interest";
import { comingSoonServices, currentServices } from "@/lib/server/service-status";
import { SERVICE_STATUS_LABELS, NOT_COMING_SOON, MAX_SERVICE_INTEREST_BODY_BYTES, visitorServiceInterestSchema } from "@/lib/service-interest";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/** The public services and their current status, for the 3D homepage (#135). A change shows within a minute. */
export async function GET(): Promise<NextResponse> {
  try {
    const services = (await currentServices()).map((service) => ({ ...service, statusLabel: SERVICE_STATUS_LABELS[service.status] }));
    return NextResponse.json({ services }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } });
  } catch (error) {
    console.error("[service-status] could not list services", error);
    return noStore(NextResponse.json({ error: "We could not load the services." }, { status: 503 }));
  }
}

/** A visitor's "I'm interested": email and address, never an account change. */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const failure = await guardServiceInterest(request);
    if (failure) return noStore(NextResponse.json({ error: failure.error }, {
      status: failure.status,
      ...(failure.retryAfterSeconds !== undefined ? { headers: { "Retry-After": String(failure.retryAfterSeconds) } } : {}),
    }));
    const body = await readJsonBody(request, MAX_SERVICE_INTEREST_BODY_BYTES);
    if (!body.ok) return noStore(body.response);
    const parsed = visitorServiceInterestSchema.safeParse(body.value);
    if (!parsed.success) return noStore(validationErrorResponse(fieldErrors(parsed.error)));
    if (!(await comingSoonServices()).some((service) => service.key === parsed.data.serviceKey)) return noStore(validationErrorResponse({ serviceKey: NOT_COMING_SOON }));
    await submitVisitorInterest(parsed.data);
    // Same answer whether the email or address was already known.
    return noStore(NextResponse.json({ received: true }, { status: 201 }));
  } catch {
    // Driver messages can contain the email or address. Do not log them.
    return noStore(NextResponse.json({ error: SERVICE_INTEREST_UNAVAILABLE }, { status: 503 }));
  }
}
