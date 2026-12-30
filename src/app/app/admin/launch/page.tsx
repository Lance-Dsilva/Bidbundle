import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import type { LaunchCommunity, LaunchStatus } from "@/lib/launch-dashboard";
import { requireRole } from "@/lib/server/auth";
import { getLaunchDashboard, LAUNCH_DASHBOARD_LIMIT } from "@/lib/server/launch-dashboard";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<LaunchStatus, string> = { active: "Active", gathering: "Gathering", not_started: "Not started" };
const STATUS_TONES: Record<LaunchStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  gathering: "bg-amber-50 text-amber-700 ring-amber-200",
  not_started: "bg-slate-100 text-slate-600 ring-slate-200",
};
const ROLLOUT_LABELS: Record<LaunchCommunity["rollout"], string> = {
  started: "Residents invited",
  not_started: "Not sent",
  not_applicable: "Neighborhood",
};

const day = (iso: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/Los_Angeles" }).format(new Date(iso));

function Announcement({ community }: Readonly<{ community: LaunchCommunity }>) {
  if (community.rollout === "not_applicable") return ROLLOUT_LABELS.not_applicable;
  return (
    <ul className="space-y-1">
      {community.approvals.map((approval) => (
        <li key={approval.serviceKey}><span className="font-semibold">{approval.serviceName}</span> approved {day(approval.approvedAt)}</li>
      ))}
      {community.approvals.length === 0 ? <li>Not approved</li> : null}
      <li>{community.emailedAt ? `Emailed ${day(community.emailedAt)}` : ROLLOUT_LABELS[community.rollout]}</li>
    </ul>
  );
}

function ServiceList({ community, render }: Readonly<{ community: LaunchCommunity; render: (service: LaunchCommunity["services"][number]) => string }>) {
  if (community.services.length === 0) return <span className="text-[10px] text-slate-400">No open service</span>;
  return (
    <ul className="space-y-1">
      {community.services.map((service) => (
        <li key={service.requestId} className="text-[11px] text-slate-700">
          <span className="font-semibold">{service.serviceLabel}</span> {render(service)}
        </li>
      ))}
    </ul>
  );
}

function InterestList({ community }: Readonly<{ community: LaunchCommunity }>) {
  if (community.interest.length === 0) return <span className="text-[10px] text-slate-400">None yet</span>;
  return (
    <ul className="space-y-1">
      {community.interest.map((entry) => (
        <li key={entry.serviceKey} className="text-[11px] text-slate-700">
          <span className="font-semibold">{entry.serviceName}</span> {entry.count}
        </li>
      ))}
    </ul>
  );
}

export default async function AdminLaunchDashboardPage() {
  await requireRole(["admin"], "/app/admin/launch");
  const { communities, truncated } = await getLaunchDashboard();

  return (
    <div className="px-4 py-6 md:px-6 xl:px-8 xl:py-7">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-5">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-emerald-700">Launch</p>
          <h1 className="mt-1 text-[25px] font-extrabold tracking-[-0.035em] text-slate-950">Where each community stands</h1>
          <p className="mt-1 text-[12px] text-slate-500">Communities closest to starting a service come first. Every number is counted from live requests, joined homes, quotes, agreements and interest sign-ups.</p>
        </div>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {communities.length === 0 ? (
            <p className="px-5 py-14 text-center text-[12px] text-slate-500">No active communities yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[9px] font-extrabold uppercase tracking-[0.13em] text-slate-400">
                    <th className="px-4 py-3">Community</th>
                    <th className="px-4 py-3">Announcement</th>
                    <th className="px-4 py-3">Interested</th>
                    <th className="px-4 py-3">Joined / needed to start</th>
                    <th className="px-4 py-3">Provider quotes</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Next step</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {communities.map((community) => (
                    <tr key={community.id} className="align-top hover:bg-slate-50/80">
                      <td className="px-4 py-3.5">
                        <Link href={`/app/admin/communities/${community.id}`} className="text-[12px] font-bold text-slate-900 hover:text-emerald-700">{community.name}</Link>
                        <p className="mt-0.5 text-[9px] text-slate-400">{community.type === "hoa" ? "HOA" : "Neighborhood"}</p>
                      </td>
                      <td className="px-4 py-3.5 text-[11px] text-slate-600"><Announcement community={community} /></td>
                      <td className="px-4 py-3.5"><InterestList community={community} /></td>
                      <td className="px-4 py-3.5"><ServiceList community={community} render={(s) => `${s.joinedHomes} of ${s.neededHomes}`} /></td>
                      <td className="px-4 py-3.5"><ServiceList community={community} render={(s) => `${s.quotesReceived} received${s.quoteChosen ? ", 1 chosen" : ""}`} /></td>
                      <td className="px-4 py-3.5"><span className={`inline-flex rounded-md px-2 py-1 text-[9px] font-bold ring-1 ring-inset ${STATUS_TONES[community.status]}`}>{STATUS_LABELS[community.status]}</span></td>
                      <td className="px-4 py-3.5">
                        <Link href={`/app/admin/communities/${community.id}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800">{community.nextStep} <Icon name="chevron-right" size={12} /></Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-[10px] text-slate-500">
            Announcement shows when a manager last approved the text for each service, and when the HOA last emailed residents about a service from Bundleen. Flyers and messages the HOA sends itself are not tracked. Interested counts “I’m interested” sign-ups matched to the community, by service.
            {truncated ? ` Showing the first ${LAUNCH_DASHBOARD_LIMIT} communities.` : ""}
          </p>
        </section>
      </div>
    </div>
  );
}
