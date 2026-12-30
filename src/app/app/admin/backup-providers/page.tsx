import { BackupProviderList } from "@/components/admin/BackupProviderList";
import { requireRole } from "@/lib/server/auth";
import { listReplaceableServices } from "@/lib/server/service-replacement";

export const dynamic = "force-dynamic";

/** Running monthly services and the providers who could take them over (#141). */
export default async function AdminBackupProvidersPage() {
  await requireRole(["admin"], "/app/admin/backup-providers");
  return <div className="px-4 py-6 md:px-6 xl:px-8 xl:py-7"><BackupProviderList services={await listReplaceableServices()} /></div>;
}
