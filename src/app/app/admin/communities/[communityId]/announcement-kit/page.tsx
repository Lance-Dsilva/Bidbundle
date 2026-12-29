import Link from "next/link";
import { notFound } from "next/navigation";

import { AnnouncementKit } from "@/components/hoa/AnnouncementKit";
import { getAnnouncementKit } from "@/lib/server/announcement-kit";
import { requireRole } from "@/lib/server/auth";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { SERVICE_TEMPLATES } from "@/lib/service-templates/catalog";

export const dynamic = "force-dynamic";

/** Admin preview of a community's resident announcement kit (#124). */
export default async function AdminAnnouncementKitPage({
  params,
  searchParams,
}: {
  params: Promise<{ communityId: string }>;
  searchParams: Promise<{ service?: string }>;
}) {
  const admin = await requireRole(["admin"], "/app/admin/communities");
  const { communityId } = await params;
  const { service: serviceParam } = await searchParams;
  const service = SERVICE_TEMPLATES.find((entry) => entry.serviceKey === serviceParam) ?? SERVICE_TEMPLATES[0];

  let result;
  try {
    result = await getAnnouncementKit(admin, communityId, service.serviceKey);
  } catch (error) {
    // Not an active HOA community: same answer as any other missing page.
    if (error instanceof HoaWorkflowError) notFound();
    throw error;
  }

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">
      <Link className="text-teal-700 underline print:hidden" href={`/app/admin/communities/${encodeURIComponent(communityId)}`}>Back to community</Link>
      <h1 className="text-3xl font-semibold print:hidden">{result.communityName}: resident announcement</h1>
      {SERVICE_TEMPLATES.length > 1 && (
        <ul className="flex flex-wrap gap-2 print:hidden" aria-label="Service">
          {SERVICE_TEMPLATES.map((entry) => (
            <li key={entry.serviceKey}>
              <Link className="bb-btn bb-btn-secondary" aria-current={entry.serviceKey === service.serviceKey ? "page" : undefined} href={`/app/admin/communities/${encodeURIComponent(communityId)}/announcement-kit?service=${encodeURIComponent(entry.serviceKey)}`}>{entry.displayName}</Link>
            </li>
          ))}
        </ul>
      )}
      <AnnouncementKit result={result} communityId={communityId} />
    </main>
  );
}
