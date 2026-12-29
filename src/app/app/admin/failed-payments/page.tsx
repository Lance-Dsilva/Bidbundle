import { FailedPaymentList } from "@/components/admin/FailedPaymentList";
import { requireRole } from "@/lib/server/auth";
import { listFailedPayments } from "@/lib/server/recurring-payment-pause";

export const dynamic = "force-dynamic";

/** Homes whose monthly bill failed and is still unpaid (#140). */
export default async function AdminFailedPaymentsPage() {
  await requireRole(["admin"], "/app/admin/failed-payments");
  return <FailedPaymentList rows={await listFailedPayments()} />;
}
