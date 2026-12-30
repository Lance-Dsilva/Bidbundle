/**
 * The calendar day of a service date.
 *
 * A date picked in a form is stored as midnight UTC, which is still the evening
 * before in California, so showing it in local time names the wrong day. A
 * midnight-UTC value is a day, not a moment; anything else is shown locally.
 */
export function serviceDayLabel(iso: string, options: Intl.DateTimeFormatOptions = {}): string {
  const date = new Date(iso);
  const dayOnly = date.getTime() % 86_400_000 === 0;
  return date.toLocaleDateString(undefined, dayOnly ? { ...options, timeZone: "UTC" } : options);
}
