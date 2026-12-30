import { NextResponse } from "next/server";
import { z } from "zod";

import { adminErrorResponse, readAdminBody, requireAdminMutation, validationErrorResponse } from "@/lib/server/admin-api";
import { replaceProvider } from "@/lib/server/service-replacement";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.strictObject({
  fromAgreementId: z.string().min(1).max(128),
  toAgreementId: z.string().min(1).max(128),
  expectedStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/** Moves a service's homes to a backup provider (#141). */
export async function POST(request: Request): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  const body = await readAdminBody(request);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  try {
    return NextResponse.json(await replaceProvider(gate.user.id, parsed.data), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminErrorResponse("service replacement", error);
  }
}
