import { HoaManagerWorkspace } from "@/components/hoa/HoaManagerWorkspace";
import { requireHoaManager } from "@/lib/server/auth";
import { getHoaManagerDashboard } from "@/lib/server/hoa-market";
import { SERVICE_TEMPLATES } from "@/lib/service-templates/catalog";
import { templateDisplay } from "@/lib/service-templates/display";
import { serviceTemplateRequestsEnabled } from "@/lib/server/service-template-requests";

export const dynamic = "force-dynamic";

export default async function HoaDashboardPage() {
  const user = await requireHoaManager();
  const dashboard = await getHoaManagerDashboard(user.id);
  return <HoaManagerWorkspace dashboard={dashboard} sharingEnabled={process.env.PUBLIC_REQUEST_SHARING === "1"} revenueShareEnabled={process.env.HOA_REVENUE_SHARE === "1"} recurringPlansEnabled={process.env.RECURRING_PLANS === "1"}
    serviceTemplates={serviceTemplateRequestsEnabled() ? SERVICE_TEMPLATES.map((template) => ({ ...templateDisplay(template), category: template.category })) : []} />;
}
