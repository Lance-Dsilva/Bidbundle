import { AnnouncementApproval } from "@/components/hoa/AnnouncementApproval";
import { CopyTextButton, PrintFlyerButton } from "@/components/hoa/AnnouncementKitActions";
import { BOARD_PACKET_DRAFT_MARKER } from "@/content/marketing/board-packet";
import { announcementKitText, type AnnouncementKitResult } from "@/lib/announcement-kit";

/**
 * Print only the flyer, on one letter-size page, whatever shell surrounds it.
 * Plain CSS rather than `print:` utilities so the manager shell needs no change.
 */
const PRINT_CSS = `
@page { size: letter; margin: 0.5in; }
@media print {
  body *:not(:has(#announcement-flyer)):not(#announcement-flyer):not(#announcement-flyer *) { display: none !important; }
  *:has(#announcement-flyer) { display: block !important; margin: 0 !important; padding: 0 !important; border: 0 !important; background: none !important; box-shadow: none !important; min-height: 0 !important; max-width: none !important; }
  #announcement-flyer { margin: 0 !important; padding: 0 !important; border: 0 !important; max-width: none !important; break-inside: avoid; font-size: 11pt; }
}`

function toDataUri(svg: string) {
  // Shown as an image, never injected as markup.
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const sectionClass = "rounded-2xl border border-[#dce7e4] bg-white p-5 sm:p-6";
const headerClass = "flex flex-wrap items-center justify-between gap-3";
const textClass = "mt-4 whitespace-pre-wrap rounded-xl bg-[#f8fafb] p-4 text-sm leading-6 text-[#243b53]";

export function AnnouncementKit({ result, communityId }: Readonly<{ result: AnnouncementKitResult; communityId?: string }>) {
  if (result.status === "not_ready") {
    return (
      <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-[#7c2d12]">
        <h2 className="text-lg font-semibold">The announcement for {result.serviceName} is not ready yet</h2>
        {result.reason === "no_share" ? (
          <p className="mt-2">
            {result.communityName} does not have a community sign-up page yet. Share a service request from Service requests first;
            that creates the page, and this kit then fills in its link and QR code.
          </p>
        ) : result.reason === "no_service_share" ? (
          <p className="mt-2">
            {result.communityName} is not currently sharing {result.serviceName}. Enable sharing for an active optional request
            for this service before sending an announcement.
          </p>
        ) : (
          <p className="mt-2">
            Community sign-up pages are not turned on yet, so there is no link or QR code to give residents. Contact Bundleen support
            to ask when it will be available.
          </p>
        )}
      </div>
    );
  }

  const { kit } = result;
  const text = announcementKitText(kit);
  const qrLabel = `QR code linking to the ${kit.communityName} sign-up page`;

  return (
    <div className="space-y-6">
      <style>{PRINT_CSS}</style>
      <p role="note" className="rounded-xl border border-[#dce7e4] bg-[#f1faf7] p-4 text-sm text-[#334e68] print:hidden">
        <strong>{BOARD_PACKET_DRAFT_MARKER}.</strong> Preview of the wording residents will see. Review it before you send it; nothing is
        sent from here. Copy the email or post into your own channels, and print the flyer for mailboxes, the clubhouse and the pool area.
      </p>

      {communityId && result.review ? (
        <AnnouncementApproval key={result.review.textHash} communityId={communityId} serviceKey={result.serviceKey} review={result.review} />
      ) : null}

      <section aria-labelledby="kit-email-heading" className={`${sectionClass} print:hidden`}>
        <div className={headerClass}>
          <h2 id="kit-email-heading" className="text-xl font-semibold text-[#102a43]">Email or newsletter</h2>
          <CopyTextButton text={text.email} label="Copy email" />
        </div>
        <p className="mt-4 text-sm text-[#334e68]"><strong>Subject:</strong> {kit.email.subject}</p>
        <div className={textClass}>{kit.email.body}</div>
      </section>

      <section aria-labelledby="kit-flyer-heading" className={sectionClass}>
        <div className={`${headerClass} print:hidden`}>
          <h2 id="kit-flyer-heading" className="text-xl font-semibold text-[#102a43]">Printable flyer</h2>
          <span className="flex flex-wrap gap-2">
            <CopyTextButton text={text.flyer} label="Copy flyer text" />
            <PrintFlyerButton />
          </span>
        </div>
        <article id="announcement-flyer" className="mx-auto mt-4 max-w-[8.5in] rounded-xl border border-[#cbd5e1] bg-white p-8 text-[#102a43]">
          <h3 className="text-3xl font-bold leading-tight">{kit.flyer.headline}</h3>
          <p className="mt-3 text-lg">{kit.flyer.subheading}</p>
          <div className="mt-6 grid gap-6 print:mt-4 sm:grid-cols-[minmax(0,1fr)_15rem] print:grid-cols-[minmax(0,1fr)_15rem]">
            <div className="space-y-4 text-base leading-7">
              <p><strong>Schedule:</strong> {kit.flyer.schedule}</p>
              <div>
                <p className="font-semibold">Each visit includes:</p>
                <ul className="list-disc pl-6">{kit.flyer.included.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
              <p><strong>How the group price works:</strong> {kit.flyer.groupPricing}</p>
              <p className="text-lg font-semibold">{kit.flyer.startsAt}</p>
              <p>{kit.flyer.planned}</p>
            </div>
            <div className="flex flex-col items-center text-center">
              <img src={toDataUri(result.qrSvg)} alt={qrLabel} width={200} height={200} className="h-[200px] w-[200px]" />
              <p className="mt-3 max-w-[16rem] text-sm">{kit.flyer.callToAction}</p>
              <p className="mt-2 break-all font-mono text-xs font-semibold">{kit.signUpUrl}</p>
            </div>
          </div>
          <p className="mt-8 border-t border-[#dce7e4] pt-4 text-sm">{kit.flyer.contact}</p>
        </article>
      </section>

      <section aria-labelledby="kit-post-heading" className={`${sectionClass} print:hidden`}>
        <div className={headerClass}>
          <h2 id="kit-post-heading" className="text-xl font-semibold text-[#102a43]">Neighborhood post</h2>
          <CopyTextButton text={text.post} label="Copy post" />
        </div>
        <p className="mt-2 text-sm text-[#64748b]">For the community&rsquo;s Facebook group or Nextdoor.</p>
        <div className={textClass}>{kit.post}</div>
      </section>
    </div>
  );
}
