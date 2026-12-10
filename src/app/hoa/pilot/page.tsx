import type { Metadata } from "next";
import Link from "next/link";

import { BundleenCompanyIcon } from "@/components/brand/BundleenCompanyIcon";
import {
  BOARD_PACKET_DRAFT_MARKER,
  BOARD_PACKET_PDF_PATH,
  boardPacketIntro,
  boardPacketSections,
  type BoardPacketBlock,
} from "@/content/marketing/board-packet";

export const metadata: Metadata = {
  title: "Board packet for the Bundleen pilot",
  description:
    "A board packet for HOA boards and managers: what Bundleen is, the draft pilot agreement, a sample resident announcement, a sample insurance certificate and the planned reserve share.",
};

function DraftMarker() {
  return <p className="mt-2 inline-block rounded border border-slate-900 px-2 py-0.5 text-xs font-semibold uppercase tracking-[0.08em] text-slate-900">{BOARD_PACKET_DRAFT_MARKER}</p>;
}

function Block({ block }: { block: BoardPacketBlock }) {
  switch (block.kind) {
    case "paragraph":
      return <p className="mt-4 text-base leading-7 text-slate-700">{block.text}</p>;
    case "list":
      return (
        <div className="mt-4">
          {block.heading && <h3 className="text-base font-semibold text-slate-900">{block.heading}</h3>}
          <ul className="mt-2 list-disc space-y-2 pl-5 text-base leading-7 text-slate-700">
            {block.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      );
    case "fields":
      return (
        <dl className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-300 bg-white">
          {block.rows.map((row) => (
            <div className="grid gap-1 px-4 py-3 sm:grid-cols-[14rem_1fr]" key={row.label}>
              <dt className="text-sm font-semibold text-slate-900">{row.label}</dt>
              <dd className="text-sm text-slate-700">{row.value}</dd>
            </div>
          ))}
        </dl>
      );
    case "quote":
      return (
        <blockquote className="mt-4 space-y-3 border-l-4 border-slate-900 bg-white py-3 pl-4 pr-3 text-base leading-7 text-slate-800">
          {block.lines.map((line) => <p key={line}>{line}</p>)}
        </blockquote>
      );
  }
}

/** Public, static board packet (#123). The same content renders the PDF. */
export default function BoardPacketPage() {
  return (
    <main className="min-h-screen bg-[#f7f8fa] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="inline-flex min-h-11 items-center gap-3 rounded-lg text-lg font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600" aria-label="Bundleen home">
          <BundleenCompanyIcon size={32} /> Bundleen
        </Link>
        <header className="mb-8 mt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">For HOA boards and community managers</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">{boardPacketIntro.title}</h1>
          <p className="mt-4 text-base leading-7 text-slate-600">{boardPacketIntro.description}</p>
          <p className="mt-3 text-sm leading-6 text-slate-600"><strong className="text-slate-900">{BOARD_PACKET_DRAFT_MARKER}.</strong> {boardPacketIntro.draftNotice}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            {/* A plain anchor: this is a file download, not a client-side navigation. */}
            <a className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600" href={BOARD_PACKET_PDF_PATH} download>
              Download board packet (PDF)
            </a>
            <Link className="text-sm font-semibold text-emerald-800 underline underline-offset-4" href="/community-onboarding">Bring Bundleen to your community</Link>
          </div>
          <nav className="mt-8" aria-label="Board packet contents">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
              {boardPacketSections.map((section) => <li key={section.id}><a className="underline underline-offset-4" href={`#${section.id}`}>{section.title}</a></li>)}
            </ol>
          </nav>
        </header>
        {boardPacketSections.map((section) => (
          <section className="mt-6 rounded-xl border border-slate-200 bg-white/60 p-5 sm:p-7" id={section.id} key={section.id} aria-labelledby={`${section.id}-title`}>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900" id={`${section.id}-title`}>{section.title}</h2>
            {section.legalDraft && <DraftMarker />}
            <p className="mt-2 text-sm text-slate-600">{section.summary}</p>
            {section.blocks.map((block, index) => <Block block={block} key={index} />)}
          </section>
        ))}
      </div>
    </main>
  );
}
