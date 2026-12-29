import type { PricedService } from "@/lib/instant-prices";

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "usd", maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
const UNIT_SHORT = { per_home_per_month: "/month", per_home_per_visit: "/visit" } as const;
const homes = (count: number) => `${count} ${count === 1 ? "home" : "homes"}`;

/** One service with its price at each group size (#117). */
export function PricedServiceCard({ service }: { service: PricedService }) {
  const unit = UNIT_SHORT[service.priceUnit];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-900">{service.name}</h3>
        <p className="text-lg font-semibold text-teal-800">from {money(service.fromCents)}{unit}</p>
      </div>
      <p className="mt-1 text-sm text-slate-600">{service.cadenceLabel}</p>
      <p className="mt-3 text-sm text-slate-700" aria-label={`${service.name} price by group size`}>
        {service.tiers.map((tier) => `${tier.label} ${money(tier.totalCents)}`).join(" · ")} {unit.replace("/", "per ")}
      </p>
      <p className="mt-2 text-sm text-slate-700">
        {homes(service.homesJoined)} joined
        {service.homesToNextTier !== null && service.nextTierCents !== null
          ? ` · ${service.homesToNextTier} more ${service.homesToNextTier === 1 ? "home" : "homes"} to lower the price to ${money(service.nextTierCents)}${unit}`
          : ""}
      </p>
      {service.basePriceFor.length ? <p className="mt-2 text-xs text-slate-500">Price for a standard home ({service.basePriceFor.join(", ")}). Includes Bundleen&apos;s fee.</p> : <p className="mt-2 text-xs text-slate-500">Includes Bundleen&apos;s fee.</p>}
    </div>
  );
}
