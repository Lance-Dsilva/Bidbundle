import type { Metadata } from "next";
import Link from "next/link";

import { ResidentTerms } from "@/components/hoa/ResidentTerms";
import { RESIDENT_TERMS_VERSION } from "@/content/legal/resident-terms";

export const metadata: Metadata = {
  title: "Resident terms · Bundleen",
  description: "The provider’s service contract and Bundleen’s platform terms that residents accept when they join a service.",
};

export default function ResidentTermsPage() {
  return (
    <main className="min-h-screen bg-[#f7f8fa] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl text-base leading-7 text-slate-700">
        <Link className="text-sm font-semibold text-emerald-800 underline underline-offset-4" href="/">Bundleen</Link>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-slate-900">Resident terms</h1>
        <p className="mt-4">You accept two separate contracts when you join a service: a service contract with your provider, and platform terms with Bundleen. Your provider’s name is shown before you join.</p>
        <p className="mt-2 text-sm">Version {RESIDENT_TERMS_VERSION}</p>
        <ResidentTerms seller="the provider named on your sign-up page" />
      </div>
    </main>
  );
}
