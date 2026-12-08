import catalog from "@/content/marketing/service-catalog.json";

type Status = keyof typeof catalog.statuses;

/** Public list of recurring services and where each one stands. */
export function ServiceCatalog() {
  return (
    <section className="catalog shell" id="services" aria-labelledby="catalog-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Services</p>
          <h2 id="catalog-title">One place for the<br />{" "}services homes need.</h2>
        </div>
        <p>We launch one service at a time, starting with pool care. The rest follow as residents ask for them.</p>
      </div>
      <ul className="catalog-list" role="list">
        {catalog.services.map((service) => {
          const status = service.status as Status;
          return (
            <li className={`catalog-item status-${status}`} key={service.key}>
              <p className="catalog-status">{catalog.statuses[status]}</p>
              <h3>{service.name}</h3>
              <p className="catalog-cadence">{service.cadence}</p>
              <p>{service.summary}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
