import type { Metadata } from "next";
import Link from "next/link";

import { BundleenCompanyIcon } from "@/components/brand/BundleenCompanyIcon";
import { AddressRequestForm } from "@/components/marketing/AddressRequestForm";

export const metadata: Metadata = { title: "Add my home to my community" };

export default function RequestAddressPage() {
  return (
    <main className="min-h-screen bg-[#f7f8fa] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-xl">
        <Link href="/" className="inline-flex min-h-11 items-center gap-3 rounded-lg text-lg font-semibold text-slate-900" aria-label="Bundleen home">
          <BundleenCompanyIcon size={32} /> Bundleen
        </Link>
        <header className="mb-8 mt-8">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Add my home to my community</h1>
          <p className="mt-4 text-base leading-7 text-slate-600">
            If your home is inside a Bundleen community but missing from its address list, ask to be added. Our team reviews every request.
          </p>
        </header>
        <AddressRequestForm />
      </div>
    </main>
  );
}
