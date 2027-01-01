import { NextResponse } from "next/server";

import { authorizeRequest } from "@/lib/server/auth";
import { guardAccountMutation, guardFailureResponse } from "@/lib/server/auth-guard";
import { logUnexpectedFailure } from "@/lib/server/errors";
import { readJsonBody, validationErrorResponse } from "@/lib/server/profile";
import {
  addResidentInterest,
  listResidentInterests,
  removeResidentInterest,
} from "@/lib/server/service-interest";
import { comingSoonServices } from "@/lib/server/service-status";
import { NOT_COMING_SOON, MAX_SERVICE_INTEREST_BODY_BYTES, residentServiceInterestSchema } from "@/lib/service-interest";
import { fieldErrors } from "@/lib/validation/profile";

/**
 * The signed-in resident's "I'm interested" choices. The account, home and
 * community all come from the session; the body names only the service.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FAILURE = "We could not update your interest. Please try again.";

export async function GET(): Promise<NextResponse> {
  const authorized = await authorizeRequest(["homeowner"]);
  if (!authorized.ok) return authorized.response;
  try {
    const interested = new Set(await listResidentInterests(authorized.user.id));
    return NextResponse.json({
      services: (await comingSoonServices()).map((service) => ({ ...service, interested: interested.has(service.key) })),
    });
  } catch (error) {
    const reference = logUnexpectedFailure("homeowner:service-interest", error);
    return NextResponse.json({ error: "We could not load coming-soon services.", reference }, { status: 500 });
  }
}

async function change(request: Request, action: (userId: string, serviceKey: string) => Promise<void>) {
  const authorized = await authorizeRequest(["homeowner"]);
  if (!authorized.ok) return authorized.response;

  const limited = await guardAccountMutation(authorized.user.id);
  if (limited) return guardFailureResponse(limited);
  const body = await readJsonBody(request, MAX_SERVICE_INTEREST_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = residentServiceInterestSchema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  try {
    // Taking interest back always works, also after the launch.
    if (action === addResidentInterest && !(await comingSoonServices()).some((service) => service.key === parsed.data.serviceKey)) return validationErrorResponse({ serviceKey: NOT_COMING_SOON });
    await action(authorized.user.id, parsed.data.serviceKey);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const reference = logUnexpectedFailure("homeowner:service-interest", error);
    return NextResponse.json({ error: FAILURE, reference }, { status: 500 });
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  return change(request, addResidentInterest);
}

export async function DELETE(request: Request): Promise<NextResponse> {
  return change(request, removeResidentInterest);
}
