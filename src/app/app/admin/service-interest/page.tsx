import { ServiceInterestTable } from "@/components/admin/ServiceInterestTable";
import { ServiceStatusList } from "@/components/admin/ServiceStatusList";
import { canLaunch, currentServices } from "@/lib/server/service-status";
import { requireRole } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export default async function AdminServiceInterestPage() {
  await requireRole(["admin"], "/app/admin/service-interest");
  const services = (await currentServices()).map(({ key, name, status }) => ({ key, name, status, canLaunch: canLaunch(key) }));
  return <div className="space-y-8 px-4 py-6 md:px-6 xl:px-8 xl:py-7"><ServiceInterestTable /><ServiceStatusList services={services} /></div>;
}
