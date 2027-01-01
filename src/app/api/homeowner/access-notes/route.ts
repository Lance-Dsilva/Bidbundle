import { NextResponse } from "next/server";

import { authorizeRequest } from "@/lib/server/auth";
import { guardAccountMutation, guardFailureResponse } from "@/lib/server/auth-guard";
import { AccessNotesUnavailableError, getResidentAccessNotes, saveResidentAccessNotes } from "@/lib/server/access-notes";
import { logUnexpectedFailure } from "@/lib/server/errors";
import { readJsonBody, validationErrorResponse } from "@/lib/server/profile";
import { MAX_ACCESS_NOTES_BODY_BYTES, residentAccessNotesSchema } from "@/lib/validation/hoa";
import { fieldErrors } from "@/lib/validation/profile";

/**
 * The signed-in resident's access notes for their own home (#142). The home
 * comes from the session's membership; the body carries only the text.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UNAVAILABLE = "Access notes are not available right now. Please try again later.";

export async function GET(): Promise<NextResponse> {
  const authorized = await authorizeRequest(["homeowner"]);
  if (!authorized.ok) return authorized.response;
  try {
    return NextResponse.json(await getResidentAccessNotes(authorized.user.id), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const reference = logUnexpectedFailure("homeowner:access-notes", error);
    return NextResponse.json({ error: "We could not load your access notes.", reference }, { status: 500 });
  }
}

export async function PUT(request: Request): Promise<NextResponse> {
  const authorized = await authorizeRequest(["homeowner"]);
  if (!authorized.ok) return authorized.response;

  const limited = await guardAccountMutation(authorized.user.id);
  if (limited) return guardFailureResponse(limited);
  const body = await readJsonBody(request, MAX_ACCESS_NOTES_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = residentAccessNotesSchema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  try {
    const outcome = await saveResidentAccessNotes(authorized.user.id, parsed.data.accessNotes, parsed.data.serviceNotes);
    if (outcome === "no_home") {
      return NextResponse.json({ error: "Access notes are for homes in a Bundleen community." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AccessNotesUnavailableError) {
      return NextResponse.json({ error: UNAVAILABLE }, { status: 503 });
    }
    const reference = logUnexpectedFailure("homeowner:access-notes", error);
    return NextResponse.json({ error: "We could not save your access notes.", reference }, { status: 500 });
  }
}
