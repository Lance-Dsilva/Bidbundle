import { NextResponse } from "next/server";

import {
  hoaErrorResponse,
  readHoaBody,
  requireProviderMutation,
  validationErrorResponse,
} from "@/lib/server/hoa-api";
import { moveServiceDay } from "@/lib/server/visit-changes";
import { dayMoveSchema } from "@/lib/validation/hoa";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ occurrenceId: string }> };

/** The awarded provider moves one recurring service day (#138). */
export async function POST(request: Request, context: RouteContext): Promise<NextResponse> {
  const gate = await requireProviderMutation();
  if (!gate.ok) return gate.response;
  const body = await readHoaBody(request);
  if (!body.ok) return body.response;
  const parsed = dayMoveSchema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  const { occurrenceId } = await context.params;

  try {
    await moveServiceDay(gate.user.id, occurrenceId, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return hoaErrorResponse("service day move", error);
  }
}
