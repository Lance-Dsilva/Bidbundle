import { z } from "zod";
import { hoaErrorResponse, readHoaBody, requireHoaMutation, requireHoaUser, validationErrorResponse } from "@/lib/server/hoa-api";
import { cancelServiceEnrollment, getServiceEnrollment, joinServiceEnrollment } from "@/lib/server/service-template-enrollment";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ requestId: string }> };
const noStore = { "Cache-Control": "private, no-store" };

const answers = z.record(z.string().regex(/^[a-z][a-z0-9_]{1,39}$/), z.string().regex(/^[a-z][a-z0-9_]{1,39}$/));
const schema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("quote"), answers }),
  z.strictObject({ action: z.literal("join"), answers, expectedTotalCents: z.number().int().min(0).max(2_147_483_647) }),
]);

/** A resident's standard-service view (#122 part 2): questions, current price, joined or not. */
export async function GET(_request: Request, context: RouteContext) {
  const gate = await requireHoaUser(); if (!gate.ok) return gate.response;
  const { requestId } = await context.params;
  try {
    return Response.json({ enrollment: await getServiceEnrollment(gate.user.id, requestId) }, { headers: noStore });
  } catch (error) {
    return hoaErrorResponse("service enrollment", error);
  }
}

/** Price answers, or join at the price the resident saw. Nothing is charged. */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireHoaMutation(); if (!gate.ok) return gate.response;
  const body = await readHoaBody(request); if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value); if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  const { requestId } = await context.params;
  try {
    const enrollment = parsed.data.action === "quote"
      ? await getServiceEnrollment(gate.user.id, requestId, parsed.data.answers)
      : await joinServiceEnrollment(gate.user.id, requestId, parsed.data);
    return Response.json({ enrollment }, { headers: noStore });
  } catch (error) {
    return hoaErrorResponse("service enrollment", error);
  }
}

/** Cancel any time. */
export async function DELETE(_request: Request, context: RouteContext) {
  const gate = await requireHoaMutation(); if (!gate.ok) return gate.response;
  const { requestId } = await context.params;
  try {
    return Response.json({ enrollment: await cancelServiceEnrollment(gate.user.id, requestId) }, { headers: noStore });
  } catch (error) {
    return hoaErrorResponse("service enrollment", error);
  }
}
