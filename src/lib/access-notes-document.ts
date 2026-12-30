/**
 * What a home's access notes hold (#142): notes for every provider, plus notes
 * for one service each. The whole document is encrypted in
 * `CommunityUnit.accessNotes`, so storage, deletion and moving homes treat it
 * as one value. A home without service notes is stored as its plain text, the
 * same as before service notes existed.
 */
export type AccessNotesDocument = { home: string | null; services: Record<string, string> };

const PREFIX = "bundleen-notes:v1:";

const clean = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

export function parseAccessNotes(text: string | null | undefined): AccessNotesDocument {
  if (!text?.startsWith(PREFIX)) return { home: clean(text), services: {} };
  try {
    const parsed = JSON.parse(text.slice(PREFIX.length)) as { home?: unknown; services?: Record<string, unknown> };
    const services = Object.entries(parsed.services ?? {}).flatMap(([key, value]) => (clean(value) ? [[key, clean(value)!] as const] : []));
    return { home: clean(parsed.home), services: Object.fromEntries(services) };
  } catch {
    // Unreadable: show nothing, because the text may hold another service's notes.
    return { home: null, services: {} };
  }
}

export function formatAccessNotes(document: AccessNotesDocument): string | null {
  const home = clean(document.home);
  const services = Object.fromEntries(Object.entries(document.services).filter(([, value]) => clean(value)));
  if (!Object.keys(services).length && !home?.startsWith(PREFIX)) return home;
  return PREFIX + JSON.stringify({ home, services });
}

/** What one service's provider may read: the notes for everyone and that service's own, never another service's. */
export function accessNotesForService(document: AccessNotesDocument, serviceKey: string | null | undefined): string | null {
  const own = serviceKey && Object.hasOwn(document.services, serviceKey) ? document.services[serviceKey] : null;
  return [document.home, own].filter(Boolean).join("\n") || null;
}
