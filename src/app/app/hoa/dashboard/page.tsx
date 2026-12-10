import { aiRecordId, requestFilter } from "@/lib/ai-navigation";
import { HoaManagerWorkspace } from "@/components/hoa/HoaManagerWorkspace";
import { requireHoaManager } from "@/lib/server/auth";
import { getHoaManagerDashboard } from "@/lib/server/hoa-market";
import { managerServiceTemplates } from "@/lib/server/service-template-requests";

export const dynamic = "force-dynamic";

export default async function HoaDashboardPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireHoaManager();
  const params = await searchParams;
  const communityId = aiRecordId.safeParse(params.community).data;
  const requestId = aiRecordId.safeParse(params.request).data;
  const status = requestFilter.safeParse(params.status).data;
  const dashboard = await getHoaManagerDashboard(user.id, communityId ? { communityId, requestId, status } : undefined);
  return <HoaManagerWorkspace dashboard={dashboard} communityId={communityId} status={status} sharingEnabled={process.env.PUBLIC_REQUEST_SHARING === "1"} revenueShareEnabled={process.env.HOA_REVENUE_SHARE === "1"} recurringPlansEnabled={process.env.RECURRING_PLANS === "1"} serviceTemplates={managerServiceTemplates()} />;
}
