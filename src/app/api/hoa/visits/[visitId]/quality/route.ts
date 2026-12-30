import { NextResponse } from "next/server";
import { readVisitPhotoForm } from "@/lib/server/visit-photos";
import { requireHoaMutation, hoaErrorResponse, validationErrorResponse } from "@/lib/server/hoa-api";
import { fieldErrors } from "@/lib/validation/profile";
import { serviceQualityReportSchema } from "@/lib/validation/service-quality";
import { reportWithPhoto } from "@/lib/server/service-quality-photos";
export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ visitId: string }> }) {
  const gate = await requireHoaMutation(); if (!gate.ok) return gate.response;
  if (gate.user.role !== "homeowner") return NextResponse.json({ error: "Resident access is required." }, { status: 403 });
  try {
    const form = await readVisitPhotoForm(request), fields = Object.fromEntries([...form].filter(([key]) => key !== "file"));
    const parsed = serviceQualityReportSchema.safeParse(fields);
    if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
    return NextResponse.json(await reportWithPhoto(gate.user.id, (await context.params).visitId, parsed.data, form.get("file")), { status: 201, headers: { "Cache-Control": "private, no-store" } }); }
  catch (error) { return hoaErrorResponse("quality report", error); }
}
