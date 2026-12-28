import { WebsiteInquiryQueue } from "@/components/admin/WebsiteInquiryQueue";
import { requireRole } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export default async function AdminWebsiteInquiriesPage() {
  await requireRole(["admin"], "/app/admin/website-inquiries");
  return <WebsiteInquiryQueue />;
}
