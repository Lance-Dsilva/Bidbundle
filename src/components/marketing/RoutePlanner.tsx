"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import pricingExample from "@/content/marketing/homepage-example.json";
import { PricingExample } from "./PricingExample";

/**
 * Interactive example street for the HOA homepage. Each service runs its own
 * route with its own provider: a pool route only visits homes with a pool,
 * and routes are never mixed. Everything here is an illustration.
 */

export type RouteService = "pool" | "garden" | "wash";

type Lot = { number: string; side: "north" | "south"; column: number; pool: boolean };

const COLUMNS = 6;
export const LOTS: Lot[] = [
  ...["1410", "1414", "1418", "1422", "1426", "1430"].map((number, column) => ({ number, side: "north" as const, column, pool: [0, 2, 3, 5].includes(column) })),
  ...["1411", "1415", "1419", "1423", "1427", "1431"].map((number, column) => ({ number, side: "south" as const, column, pool: [1, 3, 4].includes(column) })),
];

const SERVICES: Record<RouteService, { label: string; route: string; schedule: string | null; status: "launching" | "coming_soon" }> = {
  pool: { label: "Pool care", route: "Pool route", schedule: "Tuesdays, every week", status: "launching" },
  garden: { label: "Gardener", route: "Gardener route", schedule: "Thursdays, every two weeks", status: "launching" },
  wash: { label: "Car wash", route: "Car wash route", schedule: null, status: "coming_soon" },
};

const STARTING_HOMES: Record<RouteService, string[]> = {
  pool: ["1418", "1423", "1430"],
  garden: ["1414", "1419", "1426", "1427"],
  wash: [],
};

export function canJoin(service: RouteService, lot: Lot) {
  if (SERVICES[service].status !== "launching") return false;
  return service === "pool" ? lot.pool : true;
}

/** The example tier a pool route of this size pays; service starts at the smallest band. */
export function poolTierFor(homes: number) {
  const counted = Math.max(homes, pricingExample.tiers[0].minHomes);
  return pricingExample.tiers.find((tier) => counted >= tier.minHomes && (tier.maxHomes === null || counted <= tier.maxHomes)) ?? pricingExample.tiers[0];
}

function bandLabel(tier: (typeof pricingExample.tiers)[number]) {
  return tier.maxHomes === null ? `${tier.minHomes}+ home` : `${tier.minHomes}–${tier.maxHomes} home`;
}

function homesText(count: number) {
  return `${count} ${count === 1 ? "home" : "homes"}`;
}

type PlannerState = {
  service: RouteService;
  setService: (service: RouteService) => void;
  joined: string[];
  toggle: (number: string) => void;
};

const PlannerContext = createContext<PlannerState | null>(null);

function usePlanner() {
  const state = useContext(PlannerContext);
  if (!state) throw new Error("Route planner parts must sit inside <RoutePlanner>.");
  return state;
}

export function RoutePlanner({ children }: { children: ReactNode }) {
  const [service, setService] = useState<RouteService>("pool");
  const [routes, setRoutes] = useState(STARTING_HOMES);
  const state = useMemo<PlannerState>(() => ({
    service,
    setService,
    joined: routes[service],
    toggle: (number) => setRoutes((current) => {
      const homes = current[service];
      return { ...current, [service]: homes.includes(number) ? homes.filter((home) => home !== number) : [...homes, number] };
    }),
  }), [service, routes]);
  return <PlannerContext.Provider value={state}>{children}</PlannerContext.Provider>;
}

/** Route line through the joined homes only, in street order. Decorative: the readout says the same in words. */
function RouteLine({ homes }: { homes: Lot[] }) {
  if (homes.length === 0) return null;
  const ordered = [...homes].sort((a, b) => a.column - b.column || (a.side === "north" ? -1 : 1));
  const x = (lot: Lot) => lot.column * 100 + 50;
  const curb = (lot: Lot) => (lot.side === "north" ? 114 : 186);
  const d = ordered.reduce((path, lot) => `${path} H${x(lot)} V${curb(lot)} V150`, "M0 150") + ` H${COLUMNS * 100}`;
  return (
    <svg className="route-line" viewBox="0 0 600 300" aria-hidden="true" focusable="false">
      <path key={d} className="route" d={d} pathLength={1} />
      {ordered.map((lot) => <circle key={lot.number} className="stop" cx={x(lot)} cy={curb(lot)} r="7" />)}
    </svg>
  );
}

function Readout() {
  const { service, joined } = usePlanner();
  const info = SERVICES[service];
  if (info.status !== "launching") {
    return <p className="route-readout" aria-live="polite"><strong>{info.label} is coming soon.</strong> Its route opens once enough homes on a street ask for it.</p>;
  }
  const count = homesText(joined.length);
  if (service === "pool") {
    const price = joined.length === 0
      ? "Tap a home with a pool to add it."
      : joined.length < pricingExample.tiers[0].minHomes
        ? "Service starts with the first homes, at the 3–5 home price."
        : `The ${bandLabel(poolTierFor(joined.length))} example price applies.`;
    return <p className="route-readout" aria-live="polite"><strong>{count} on the pool route.</strong> {price} Only homes with a pool can join it.</p>;
  }
  return <p className="route-readout" aria-live="polite"><strong>{count} on the gardener route.</strong> One gardener serves all of them. The price comes from real provider quotes for your community.</p>;
}

export function RouteExplorer() {
  const { service, setService, joined, toggle } = usePlanner();
  const info = SERVICES[service];
  const onRoute = LOTS.filter((lot) => joined.includes(lot.number));
  return (
    <div className="route-explorer">
      <div className="route-services" role="group" aria-label="Choose a service route">
        {(Object.keys(SERVICES) as RouteService[]).map((key) => (
          <button key={key} type="button" className="route-service" aria-pressed={service === key} onClick={() => setService(key)}>
            {SERVICES[key].label}
            {SERVICES[key].status === "coming_soon" ? <span className="route-service-soon">Coming soon</span> : null}
          </button>
        ))}
      </div>
      <p className="route-name">
        <strong>{info.route}</strong>
        <span>{info.schedule ?? "Not running yet"}</span>
        <span>{info.status === "launching" ? "One provider" : "No provider yet"}</span>
      </p>
      <div className={`street is-${service}`}>
        {LOTS.map((lot) => {
          const joinable = canJoin(service, lot);
          const on = joined.includes(lot.number);
          const className = `lot lot-${lot.side}${lot.pool ? " has-pool" : ""}${on ? " is-on" : ""}${joinable ? "" : " is-off"}`;
          const style = { gridColumn: lot.column + 1, gridRow: lot.side === "north" ? 1 : 3 };
          const body = (
            <>
              <span className="house" aria-hidden="true" />
              <span className={lot.pool ? "pool" : "tree"} aria-hidden="true" />
              <span className="curb">{lot.number}</span>
            </>
          );
          return joinable
            ? <button key={lot.number} type="button" className={className} style={style} aria-pressed={on} aria-label={`${lot.number}${lot.pool ? ", has a pool" : ""}`} onClick={() => toggle(lot.number)}>{body}</button>
            : <div key={lot.number} className={className} style={style} aria-hidden="true">{body}</div>;
        })}
        <div className="road" aria-hidden="true" />
        <RouteLine homes={onRoute} />
      </div>
      <p className="route-caption">Example street. Each service runs its own route with one provider.{info.status === "launching" ? ` Tap a home to add it to the ${info.route.toLowerCase()}.` : ""}</p>
      <Readout />
    </div>
  );
}

/** The example price card, marking the band the example pool route has reached. */
export function RoutePricing() {
  const { service, joined } = usePlanner();
  return <PricingExample activeMinHomes={service === "pool" && joined.length > 0 ? poolTierFor(joined.length).minHomes : undefined} />;
}
