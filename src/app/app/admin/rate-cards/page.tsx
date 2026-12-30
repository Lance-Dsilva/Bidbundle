import { RateCardList } from "@/components/admin/RateCardList";
import { requireRole } from "@/lib/server/auth";
import { listRateCards } from "@/lib/server/rate-cards-admin";

export const dynamic = "force-dynamic";

/** Every provider's rate card by service and area (#119). */
export default async function AdminRateCardsPage() {
  await requireRole(["admin"], "/app/admin/rate-cards");
  return <RateCardList {...await listRateCards()} />;
}
