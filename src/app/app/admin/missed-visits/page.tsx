import { MissedVisitList } from "@/components/admin/MissedVisitList";
import { requireRole } from "@/lib/server/auth";
import { listMissedDays } from "@/lib/server/missed-visits";

export const dynamic = "force-dynamic";

/** Service days with visits the provider did not complete on time (#141). */
export default async function AdminMissedVisitsPage() {
  await requireRole(["admin"], "/app/admin/missed-visits");
  return <div className="px-4 py-6 md:px-6 xl:px-8 xl:py-7"><MissedVisitList rows={await listMissedDays()} /></div>;
}
