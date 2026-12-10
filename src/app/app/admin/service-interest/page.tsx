import { ServiceInterestTable } from "@/components/admin/ServiceInterestTable";
import { requireRole } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export default async function AdminServiceInterestPage() {
  await requireRole(["admin"], "/app/admin/service-interest");
  return <ServiceInterestTable />;
}
