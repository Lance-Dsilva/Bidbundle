import { NextResponse } from "next/server";
import { requireAdminMutation } from "@/lib/server/admin-api";
import { readHoaBody, hoaErrorResponse, validationErrorResponse } from "@/lib/server/hoa-api";
import { fieldErrors } from "@/lib/validation/profile";
import { serviceQualityResolutionSchema } from "@/lib/validation/service-quality";
import { reconcileQualityResolution } from "@/lib/server/service-quality-resolution";
import { requestQualityResolution } from "@/lib/server/service-quality";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ claimId: string }> }) {
  const gate = await requireAdminMutation(); if (!gate.ok) return gate.response;
  const body = await readHoaBody(request); if (!body.ok) return body.response;
  const parsed = serviceQualityResolutionSchema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  try {
    const { claimId } = await context.params, requested = await requestQualityResolution(gate.user.id, claimId, parsed.data);
    // No refund is needed for a visit that is not on a bill yet: it is left off.
    return NextResponse.json(parsed.data.action === "request_refund" ? await reconcileQualityResolution(claimId) : requested, { status: 202 });
  }
  catch (error) { return hoaErrorResponse("quality resolution", error); }
}
