import { ServiceOfferList } from "@/components/admin/ServiceOfferList";
import { requireRole } from "@/lib/server/auth";
import { listServiceOffers } from "@/lib/server/service-offers";

export const dynamic = "force-dynamic";

/** Bundleen presents a checked provider for a standard service; residents then choose to join (#146). */
export default async function AdminServiceOffersPage() {
  await requireRole(["admin"], "/app/admin/service-offers");
  return <div className="px-4 py-6 md:px-6 xl:px-8 xl:py-7"><ServiceOfferList requests={await listServiceOffers()} /></div>;
}
