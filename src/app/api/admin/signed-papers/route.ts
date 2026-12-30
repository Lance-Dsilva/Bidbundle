import { NextResponse } from "next/server";

import { adminErrorResponse, readAdminBody, requireAdminMutation, validationErrorResponse } from "@/lib/server/admin-api";
import { recordSignedPaper, signedPaperSchema } from "@/lib/server/signed-papers";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Records one paper that was signed outside the app (#146). */
export async function POST(request: Request): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  const body = await readAdminBody(request);
  if (!body.ok) return body.response;
  const parsed = signedPaperSchema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  try {
    return NextResponse.json({ id: await recordSignedPaper(gate.user, parsed.data) }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminErrorResponse("signed paper", error);
  }
}
