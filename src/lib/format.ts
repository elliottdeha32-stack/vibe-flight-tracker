const pad = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatUtcTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}Z`;
}

export function formatUtcDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "2026-12-11 09:30+00:00" -> "09:30" (airport-local wall clock time) */
export function formatLocalTime(local: string | undefined): string | undefined {
  const m = local?.match(/[T ](\d{2}:\d{2})/);
  return m?.[1];
}

/** Relative to now, for "latest flights" lists: "3h 20m ago". */
export function formatAgo(iso: string, now: number = Date.now()): string {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 48 * 60) return `${Math.floor(mins / 60)}h ${pad(mins % 60)}m ago`;
  return `${Math.floor(mins / 1440)}d ago`;
}
