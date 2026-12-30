import Link from "next/link";
import { notFound } from "next/navigation";

import { ProviderAdminControls } from "@/components/admin/ProviderAdminControls";
import { SignedPapers } from "@/components/admin/SignedPapers";
import { AppPageHeader } from "@/components/layout/AppPageHeader";
import { requireRole } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { getProviderDetail } from "@/lib/server/providers-admin";
import { listSignedPapers } from "@/lib/server/signed-papers";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ userId: string }> };

export default async function AdminProviderDetailPage({ params }: PageProps) {
  const user = await requireRole(["admin"], "/app/admin/providers");

  const { userId } = await params;
  // Operations staff keep provider-support access without receiving private
  // document references or the controls reserved for credential reviewers.
  const provider = await getProviderDetail(userId, { includeCredentials: !user.adminIsStaffAccount });
  if (!provider) notFound();
  const [papers, communities] = user.adminIsStaffAccount ? [null, []] : await Promise.all([
    listSignedPapers({ providerUserId: userId }),
    db.community.findMany({ where: { type: "hoa", status: "active" }, orderBy: { name: "asc" }, take: 500, select: { id: true, name: true } }),
  ]);

  return (
    <div className="flex flex-col">
      <AppPageHeader
        title={provider.companyName ?? provider.user.fullName}
        subtitle={provider.companyName ? provider.user.fullName : "Service provider"}
        action={
          <Link
            href="/app/admin/providers"
            className="text-[12px] font-semibold"
            style={{ color: "var(--teal-800)" }}
          >
            ← All providers
          </Link>
        }
      />

      <div className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-6 xl:px-8">
        <ProviderAdminControls initialProvider={provider} />
        {papers ? <div className="mt-5"><SignedPapers owner={{ providerUserId: userId, communities }} papers={papers} /></div> : null}
      </div>
    </div>
  );
}
