"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { BundleenAiHost } from "@/components/ai/BundleenAiHost";
import { AppBottomNav } from "@/components/layout/AppBottomNav";
import { AppTopbar } from "@/components/layout/AppTopbar";
import { useViewerContext } from "@/hooks/useViewerContext";

export default function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();

  if (
    pathname.startsWith("/app/homeowner") ||
    pathname.startsWith("/app/provider") ||
    pathname.startsWith("/app/hoa") ||
    pathname.startsWith("/app/admin") ||
    pathname.startsWith("/app/support")
  ) {
    return <BundleenAiHost>{children}</BundleenAiHost>;
  }

  return <SharedPageShell>{children}</SharedPageShell>;
}

function SharedPageShell({ children }: Readonly<{ children: ReactNode }>) {
  const { context } = useViewerContext();
  return (
    <div className="bb-app-shell">
      <AppTopbar context={context} />
      <main className="bb-container">{children}</main>
      <AppBottomNav context={context} />
    </div>
  );
}
