"use client";

import { useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";

type Service = { key: string; name: string; interested: boolean };

/**
 * Coming-soon services on the resident dashboard (#127). "I'm interested" is
 * recorded against the resident's home and community; they can take it back.
 */
export function ComingSoonServices({ embedded = false, excludeKeys = [] }: { embedded?: boolean; excludeKeys?: readonly string[] } = {}) {
  const [services, setServices] = useState<Service[] | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ services: Service[] }>("/homeowner/service-interest", { cache: "no-store" })
      .then((result) => { if (active) setServices(result.services); })
      .catch(() => { if (active) { setLoadFailed(true); setServices([]); } });
    return () => { active = false; };
  }, []);

  const shown = services?.filter((service) => !excludeKeys.includes(service.key)) ?? null;
  if (embedded && loadFailed) return <p className="mt-2 text-xs text-[var(--muted)]">Coming-soon services could not be loaded. Refresh to try again.</p>;
  if (!shown || shown.length === 0) return embedded && shown ? <p className="mt-2 text-xs text-[var(--muted)]">Nothing else is coming soon yet.</p> : null;

  const toggle = async (service: Service) => {
    setBusyKey(service.key);
    setError(null);
    try {
      await apiFetch("/homeowner/service-interest", {
        method: service.interested ? "DELETE" : "POST",
        body: JSON.stringify({ serviceKey: service.key }),
        cache: "no-store",
      });
      setServices((current) => current?.map((item) => item.key === service.key ? { ...item, interested: !item.interested } : item) ?? null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusyKey(null);
    }
  };

  const list = (
      <div>
        <p style={{ margin: "0 0 12px", color: "var(--muted)", fontSize: 13 }}>
          Tell us what you want next. We&apos;ll let you know once when it launches for your home.
        </p>
        {error ? <p role="alert" style={{ color: "#b42318", fontSize: 13 }}>{error}</p> : null}
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {shown.map((service) => (
            <li key={service.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <strong style={{ fontSize: 14, color: "var(--ink-900)" }}>{service.name}</strong>
              <button
                type="button"
                className={service.interested ? "bb-btn" : "bb-btn bb-btn-primary"}
                style={{ height: 34, padding: "0 14px", fontSize: 13 }}
                aria-pressed={service.interested}
                disabled={busyKey === service.key}
                onClick={() => void toggle(service)}
              >
                {service.interested ? "Interested ✓ · Remove" : "I'm interested"}
              </button>
            </li>
          ))}
        </ul>
      </div>
  );
  // Inside "Services in [HOA name]" (#126) the section heading comes from the page.
  if (embedded) return <div className="mt-2">{list}</div>;
  return (
    <>
      <div className="bb-section-label">Coming soon</div>
      <article className="bb-card bb-card-pad">{list}</article>
    </>
  );
}
