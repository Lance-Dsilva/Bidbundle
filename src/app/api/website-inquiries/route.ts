import { NextResponse } from "next/server";

import { guardWebsiteInquiry, WEBSITE_INQUIRY_UNAVAILABLE } from "@/lib/server/community-interest-guard";
import { readJsonBody, validationErrorResponse } from "@/lib/server/profile";
import { submitWebsiteInquiry } from "@/lib/server/website-inquiries";
import { fieldErrors } from "@/lib/validation/profile";
import { MAX_WEBSITE_INQUIRY_BODY_BYTES, websiteInquirySchema } from "@/lib/validation/website-inquiry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/** Public homepage forms. Stores an inquiry; never an account or permission change. */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const failure = await guardWebsiteInquiry(request);
    if (failure) return noStore(NextResponse.json({ error: failure.error }, {
      status: failure.status,
      ...(failure.retryAfterSeconds !== undefined ? { headers: { "Retry-After": String(failure.retryAfterSeconds) } } : {}),
    }));
    const body = await readJsonBody(request, MAX_WEBSITE_INQUIRY_BODY_BYTES);
    if (!body.ok) return noStore(body.response);
    const parsed = websiteInquirySchema.safeParse(body.value);
    if (!parsed.success) return noStore(validationErrorResponse(fieldErrors(parsed.error)));
    await submitWebsiteInquiry(parsed.data);
    return noStore(NextResponse.json({ received: true }, { status: 201 }));
  } catch {
    // Driver messages can contain contact data. Do not log or serialize them.
    return noStore(NextResponse.json({ error: WEBSITE_INQUIRY_UNAVAILABLE }, { status: 503 }));
  }
}
