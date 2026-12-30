import type { Metadata } from "next";

import { HoaHomePage } from "@/components/marketing/HoaHomePage";
import { homepageServices } from "@/lib/server/service-status";

export const metadata: Metadata = {
  title: "Bundleen for HOAs — Recurring services, cheaper with neighbors",
  description:
    "Bring recurring home services to your HOA's residents at no cost to the association. Neighbors join the same service, and the price drops as more homes sign up.",
};

/** Refreshed at once when an administrator changes a service's status (#135), and every hour in any case. */
export const revalidate = 3600;

export default async function HomePage() {
  return <HoaHomePage services={await homepageServices()} />;
}
