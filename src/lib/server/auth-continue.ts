import "server-only";

import { auth, currentUser } from "@clerk/nextjs/server";

import { activateApprovedAdminIdentity } from "@/lib/server/admin-access";
import { db } from "@/lib/server/db";
import { isHoaManager } from "@/lib/server/hoa";
import { DASHBOARD_BY_ROLE, isAppRole } from "@/lib/validation/auth";

/**
 * Resolves a signed-in Clerk session to the path of the user's live Bundleen
 * home. Identity comes only from the session, never from the request.
 */
export async function resolveContinueDestination(): Promise<string> {
  const { userId } = await auth();
  if (!userId) return "/sign-in";

  // A primary owner or approved staff member may not yet have a Bundleen row
  // (for example, their first sign-in followed an owner-issued approval).
  // Clerk proves the exact verified email before the grant is activated.
  const identity = await currentUser();
  const primaryEmail = identity?.emailAddresses.find(
    (item) => item.id === identity.primaryEmailAddressId,
  );
  if (identity && primaryEmail) {
    await activateApprovedAdminIdentity({
      clerkUserId: identity.id,
      email: primaryEmail.emailAddress,
      emailVerified: primaryEmail.verification?.status === "verified",
      fullName:
        identity.fullName ||
        [identity.firstName, identity.lastName].filter(Boolean).join(" ") ||
        primaryEmail.emailAddress.split("@")[0],
    });
  }

  const profile = await db.user.findUnique({
    where: { clerkUserId: userId },
    select: { id: true, role: true },
  });

  if (!profile || !isAppRole(profile.role)) return "/get-started/profile";
  // Compatibility for manager identities created before `hoa_staff` became a
  // first-class account type. New staff invitations never take this path.
  if (profile.role === "homeowner" && (await isHoaManager(profile.id))) {
    return "/app/hoa/dashboard";
  }
  return DASHBOARD_BY_ROLE[profile.role];
}
