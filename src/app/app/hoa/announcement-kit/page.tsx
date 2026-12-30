import Link from "next/link";
import { redirect } from "next/navigation";

import { AnnouncementKit } from "@/components/hoa/AnnouncementKit";
import { listManagedHoaCommunities } from "@/lib/server/amenity-auth";
import { getAnnouncementKit } from "@/lib/server/announcement-kit";
import { requireHoaManager } from "@/lib/server/auth";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { servicePresentable } from "@/lib/sales-tax";
import { SERVICE_TEMPLATES } from "@/lib/service-templates/catalog";

export const dynamic = "force-dynamic";

/** Only services a provider can be presented for; the others have nothing to announce yet. */
const SERVICES = SERVICE_TEMPLATES.filter((entry) => servicePresentable(entry.serviceKey));

/**
 * Resident announcement kit (#124) for the HOA manager dashboard.
 *
 * The community comes from the manager's own live assignments; an id in the
 * query string only chooses among them. `getAnnouncementKit` re-checks the
 * assignment for the chosen community before reading anything.
 */
export default async function HoaAnnouncementKitPage({
  searchParams,
}: {
  searchParams: Promise<{ community?: string; service?: string }>;
}) {
  const user = await requireHoaManager("/app/hoa/announcement-kit");
  const communities = await listManagedHoaCommunities(user.id);
  if (communities.length === 0) redirect("/app/hoa/dashboard");

  const params = await searchParams;
  const community = communities.find((entry) => entry.id === params.community) ?? communities[0];
  const service = SERVICES.find((entry) => entry.serviceKey === params.service) ?? SERVICES[0];
  let result: Awaited<ReturnType<typeof getAnnouncementKit>>;
  try {
    result = await getAnnouncementKit(user, community.id, service.serviceKey);
  } catch (error) {
    // Access can be revoked between listing the communities and reading the kit.
    if (error instanceof HoaWorkflowError) redirect("/app/hoa/dashboard");
    throw error;
  }
  const href = (communityId: string, serviceKey: string) =>
    `/app/hoa/announcement-kit?community=${encodeURIComponent(communityId)}&service=${encodeURIComponent(serviceKey)}`;

  return (
    <div className="space-y-6">
      <header className="print:hidden">
        <span className="bb-eyebrow">{result.communityName}</span>
        <h1 className="bb-page-heading">Resident announcement</h1>
        <p className="bb-page-subtitle">
          An email, a printable flyer with a QR code, and a short post that tell residents about an optional service and link
          them to your community&rsquo;s sign-up page.
        </p>
      </header>

      {(communities.length > 1 || SERVICES.length > 1) && (
        <nav aria-label="Choose community and service" className="flex flex-wrap gap-4 print:hidden">
          {communities.length > 1 && (
            <ul className="flex flex-wrap gap-2" aria-label="Community">
              {communities.map((entry) => (
                <li key={entry.id}>
                  <Link className="bb-btn bb-btn-secondary" aria-current={entry.id === community.id ? "page" : undefined} href={href(entry.id, service.serviceKey)}>{entry.name}</Link>
                </li>
              ))}
            </ul>
          )}
          {SERVICES.length > 1 && (
            <ul className="flex flex-wrap gap-2" aria-label="Service">
              {SERVICES.map((entry) => (
                <li key={entry.serviceKey}>
                  <Link className="bb-btn bb-btn-secondary" aria-current={entry.serviceKey === service.serviceKey ? "page" : undefined} href={href(community.id, entry.serviceKey)}>{entry.displayName}</Link>
                </li>
              ))}
            </ul>
          )}
        </nav>
      )}

      <AnnouncementKit result={result} communityId={community.id} />
    </div>
  );
}
