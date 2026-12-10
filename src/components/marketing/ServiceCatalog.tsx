import catalog from "@/content/marketing/service-catalog.json";

import { ServiceInterestButton } from "./ServiceInterestButton";

type Status = keyof typeof catalog.statuses;
type Service = { key: string; name: string; status: string; cadence?: string; summary?: string };

/** Fails the build and tests on a status typo instead of rendering an empty label. */
export function catalogStatus(status: string): Status {
  if (!Object.hasOwn(catalog.statuses, status)) throw new Error(`Unknown service status "${status}" in service-catalog.json`);
  return status as Status;
}

/**
 * Public list of recurring services and where each one stands. Only services
 * that are launching or live describe their scope; coming-soon services show
 * their name and status until they have a template (#121), with an "I'm
 * interested" button (#127).
 */
export function ServiceCatalog() {
  return (
    <section className="catalog shell" id="services" aria-labelledby="catalog-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Services</p>
          <h2 id="catalog-title">One place for the<br />{" "}services homes need.</h2>
        </div>
        <p>We start in California with pool care and a gardener. More services follow as residents ask for them.</p>
      </div>
      <ul className="catalog-list" role="list">
        {(catalog.services as Service[]).map((service) => {
          const status = catalogStatus(service.status);
          return (
            <li className={`catalog-item status-${status}`} key={service.key}>
              <p className="catalog-status">{catalog.statuses[status]}</p>
              <h3>{service.name}</h3>
              {status !== "coming_soon" && service.cadence ? <p className="catalog-cadence">{service.cadence}</p> : null}
              {status !== "coming_soon" && service.summary ? <p>{service.summary}</p> : null}
              {status === "coming_soon" ? <ServiceInterestButton serviceKey={service.key} serviceName={service.name} /> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
