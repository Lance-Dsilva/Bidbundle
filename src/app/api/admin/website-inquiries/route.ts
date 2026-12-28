import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/server/admin-api";
import { listWebsiteInquiries } from "@/lib/server/website-inquiries";
import { websiteInquiryListQuerySchema } from "@/lib/validation/website-inquiry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/** Uses the same live administrator grant gate as existing CRM customer reads. */
export async function GET(request: Request): Promise<NextResponse> {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return noStore(gate.response);
    const params = new URL(request.url).searchParams;
    const query = websiteInquiryListQuerySchema.safeParse(Object.fromEntries(params));
    if (!query.success || [...params.keys()].some((key) => params.getAll(key).length !== 1)) {
      return noStore(NextResponse.json({ error: "Choose a valid page and page size." }, { status: 400 }));
    }
    return noStore(NextResponse.json(await listWebsiteInquiries(query.data)));
  } catch {
    return noStore(NextResponse.json({ error: "We could not load website inquiries. Please try again." }, { status: 503 }));
  }
}
