import { z } from "zod";

import { readAdminBody, requireAdminOwnerMutation, validationErrorResponse } from "@/lib/server/admin-api";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { refundMonthlyVisit, retryMonthlyRefund } from "@/lib/server/monthly-bill-refunds";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("request"), id: z.uuid(), amountCents: z.number().int().positive().max(2147483647), reason: z.enum(["service_quality", "duplicate", "requested_by_customer"]), confirmed: z.literal(true) }),
  z.strictObject({ action: z.literal("retry"), id: z.uuid() }),
]);

/** An owner refunds one visit on a monthly bill (#146). */
export async function POST(request: Request, context: { params: Promise<{ visitId: string }> }) {
  const headers = { "Cache-Control": "private, no-store" };
  const gate = await requireAdminOwnerMutation();
  if (!gate.ok) return gate.response;
  const body = await readAdminBody(request);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  const { visitId } = await context.params;
  try {
    const input = parsed.data;
    const result = input.action === "request"
      ? await refundMonthlyVisit(gate.user.id, visitId, { id: input.id, amountCents: input.amountCents, reason: input.reason })
      : await retryMonthlyRefund(gate.user.id, visitId, input.id);
    return Response.json(result, { status: result.state === "succeeded" ? 200 : 202, headers });
  } catch (error) {
    const known = error instanceof HoaWorkflowError;
    return Response.json({ error: known ? error.message : "Refund is temporarily unavailable. Refresh before retrying." }, { status: known ? error.status : 503, headers });
  }
}
