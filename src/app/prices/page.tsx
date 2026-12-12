import type { Metadata } from "next";
import Link from "next/link";

import { BundleenCompanyIcon } from "@/components/brand/BundleenCompanyIcon";
import { InstantPrices } from "@/components/marketing/InstantPrices";

export const metadata: Metadata = {
  title: "Prices for your address | Bundleen",
  description: "Enter your address to see every Bundleen service in your community and what you would pay. No account needed.",
};

export default function PricesPage() {
  return (
    <main className="min-h-screen bg-[#f7f8fa] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="inline-flex min-h-11 items-center gap-3 rounded-lg text-lg font-semibold text-slate-900" aria-label="Bundleen home">
          <BundleenCompanyIcon size={32} /> Bundleen
        </Link>
        <header className="mb-8 mt-8">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">See prices for your home</h1>
          <p className="mt-4 text-base leading-7 text-slate-600">
            Enter your address to see the services in your community and what you would pay. Prices drop as more neighbors join. No account needed.
          </p>
        </header>
        <InstantPrices />
      </div>
    </main>
  );
}
