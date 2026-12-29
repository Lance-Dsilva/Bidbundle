import { homeResidencySchema } from "@/lib/home-residency";
import { moveOutOfHome, setHomeResidency } from "@/lib/server/home-residency";
import { hoaErrorResponse, readHoaBody, requireHoaMutation, validationErrorResponse } from "@/lib/server/hoa-api";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
type Context = { params: Promise<{ communityId: string }> };
const noStore = { "Cache-Control": "private, no-store" };

/** The resident owns or rents their home (#144). */
export async function POST(request: Request, context: Context) {
  const gate = await requireHoaMutation(); if (!gate.ok) return gate.response;
  const body = await readHoaBody(request); if (!body.ok) return body.response;
  const parsed = homeResidencySchema.safeParse(body.value); if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  try {
    await setHomeResidency(gate.user.id, (await context.params).communityId, parsed.data);
    return Response.json({ ok: true }, { headers: noStore });
  } catch (error) { return hoaErrorResponse("home residency", error); }
}

/** The resident moved out: their membership and services end now. */
export async function DELETE(_request: Request, context: Context) {
  const gate = await requireHoaMutation(); if (!gate.ok) return gate.response;
  try {
    await moveOutOfHome(gate.user.id, (await context.params).communityId);
    return Response.json({ ok: true }, { headers: noStore });
  } catch (error) { return hoaErrorResponse("home move-out", error); }
}
