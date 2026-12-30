"use client";

import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { isTabActive, tabsByRole, useAppRole } from "@/components/layout/AppBottomNav";
import { roleLine } from "@/components/layout/ViewerIdentity";
import { BundleenCompanyIcon } from "@/components/brand/BundleenCompanyIcon";
import type { ViewerContext } from "@/lib/community-types";

export function AppTopbar({ context }: { context: ViewerContext | null }) {
  const pathname = usePathname();
  const role = useAppRole(context?.role);
  const tabs = tabsByRole[role];

  if (pathname === "/app/homeowner/dashboard") return null;

  return (
    <header className="bb-topbar">
      <div className="bb-container" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 }}>
        <Link href={tabs[0].href} className="bb-brand" aria-label="Bundleen home">
          <BundleenCompanyIcon size={38} />
          <span>Bundleen</span>
        </Link>

        <nav className="bb-nav-links" aria-label="Application navigation">
          <Link href="/app/board" className={pathname === "/app/board" ? "active" : ""}>Board review</Link>
          {tabs.map((tab) => (
            <Link key={tab.href} href={tab.href} className={isTabActive(tab, pathname) ? "active" : ""}>
              {tab.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center" style={{ gap: 12 }}>
          {context && (
            <div className="hidden text-right leading-tight sm:block">
              <strong className="block text-[13px]" style={{ color: "var(--ink-900)" }}>
                {context.fullName}
              </strong>
              <span className="block text-[11px]" style={{ color: "var(--muted)" }}>
                {roleLine(context)}
              </span>
            </div>
          )}
          <UserButton
            appearance={{
              elements: { avatarBox: "h-9 w-9" },
            }}
          />
        </div>
      </div>
    </header>
  );
}
