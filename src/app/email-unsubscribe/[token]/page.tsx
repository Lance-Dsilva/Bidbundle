import type { Metadata } from "next";

import { EmailUnsubscribe } from "@/components/account/EmailUnsubscribe";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Stop Bundleen emails", robots: { index: false, follow: false, noarchive: true }, referrer: "no-referrer" };

export default async function EmailUnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  return <EmailUnsubscribe token={(await params).token} />;
}
