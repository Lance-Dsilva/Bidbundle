import type { Metadata } from "next";

import { AudienceLanding } from "@/components/marketing/AudienceLanding";

export const metadata: Metadata = {
  title: "Bundleen for HOAs — Recurring home services, one route per service",
  description:
    "Bring recurring pool care and gardening to your HOA's residents at no cost to the association. Each service runs its own route with one provider, and the price drops as more homes join it.",
};

export default function HomePage() {
  return (
    <AudienceLanding
      audience="hoa"
      eyebrow="For HOA boards and community managers"
      title={<>One route per service. <em>Residents will just text.</em></>}
      description="Bundleen will run recurring pool care and a gardener for your residents, at no cost to your HOA, with car wash and more coming soon. Each service runs its own route with one provider, so neighbors on a pool route share one pool provider, and the price drops as more homes join."
      plannedAgent="Residents text a Bundleen agent to confirm tomorrow’s visit, move it to the provider’s next route day, see before-and-after photos, or report a problem."
      action={{ href: "/community-onboarding", label: "Bring Bundleen to your community" }}
      pricingExample
      serviceCatalog
      benefitsTitle={<>Nothing for your HOA to run.</>}
      benefits={[
        { icon: "leaf", title: "Prices that drop together", body: "Service can start with the first homes. As more neighbors join, the group reaches lower price bands and everyone pays less." },
        { icon: "clean", title: "One trusted provider per service", body: "Licensed, insured local providers quote one price per group size, so residents compare like with like." },
        { icon: "calendar", title: "Light work for your HOA", body: "Approve the announcement to residents. Bundleen handles sign-ups, scheduling and resident questions." },
      ]}
      story={{
        title: <>More homes on a street.<br />{" "}<em>Lower prices.</em></>,
        paragraphs: [
          "A provider serving many homes on the same streets spends less time driving and can charge each home less. Bundleen groups neighbors who want the same recurring service so that saving reaches residents.",
          "Residents choose the services they want. Your HOA never has to run a vendor program, collect payments or field service calls.",
        ],
        plannedTerms: "Planned for the first pilot: residents join or cancel a service any time, pay monthly after completed visits, and a problem reported within 48 hours of a visit is fixed or not charged. Reserve-fund revenue sharing is planned, subject to your community’s proposal. Your association’s terms will be confirmed before any paid pilot begins.",
      }}
      steps={[
        { title: "Introduce your community.", body: "Tell us about your HOA through community onboarding, and approve the announcement we prepare for your residents." },
        { title: "Residents choose services.", body: "Homeowners sign up for the services they want, starting with pool care and a gardener." },
        { title: "Service starts with the first homes.", body: "A licensed, insured local provider begins once neighbors join, at the price for the smallest group." },
        { title: "Prices drop as the group grows.", body: "When the group reaches the next size band, everyone’s price drops, and residents see where it stands." },
      ]}
      questions={[
        { question: "Who is Bundleen for?", answer: "HOA boards and community managers bring Bundleen to the community. Residents then sign up for the recurring home services they want. We start with pool care and a gardener, and add pest control and more as residents ask for them." },
        { question: "Does the association pay to get started?", answer: "Bringing Bundleen to your HOA has no cost to the association. Residents pay for the services they choose, with any paid pilot terms shared before they commit." },
        { question: "Who selects the provider?", answer: "Bundleen collects quotes from licensed, insured local providers. Your community’s authorized manager reviews them before a provider is selected, and your HOA’s own approval requirements still apply." },
        { question: "What sets the residents’ price?", answer: "The provider quotes one price for each group size. Residents see one all-in monthly price, with no other fees. It drops when the group reaches the next size band." },
        { question: "What do we bring to our board?", answer: "Our board packet has a one-page overview, the draft pilot agreement, a sample resident announcement, a sample insurance certificate and a note on the planned reserve share. The legal sections are drafts pending legal review.", link: { href: "/hoa/pilot", label: "Read the board packet" } },
      ]}
      start={{ title: <>Start your community’s<br />{" "}<em>first route.</em></>, body: "Start a conversation about your HOA’s residents and the services they need." }}
    />
  );
}
