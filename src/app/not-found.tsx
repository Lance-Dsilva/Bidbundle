import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found · Bundleen" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-5 text-center" style={{ color: "var(--ink-900)" }}>
      <h1 className="text-2xl font-bold">We could not find that page</h1>
      <p style={{ color: "var(--ink-700)" }}>The link may be old, or the page may have moved.</p>
      <Link href="/" className="bb-btn bb-btn-primary">Go to Bundleen</Link>
    </main>
  );
}
