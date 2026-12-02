/** Shown where a date or value is missing. */
const MISSING = 'Not set';

function parse(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(iso: string | null | undefined): string {
  const date = parse(iso);
  if (!date) return MISSING;
  return date.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDate(iso: string | null | undefined): string {
  const date = parse(iso);
  if (!date) return MISSING;
  return date.toLocaleDateString('en-GB', { dateStyle: 'medium' });
}

/** A `datetime-local` input value (local wall time) to an ISO string the API accepts. */
export function toOffsetIso(localValue: string): string {
  return new Date(localValue).toISOString();
}

/** An ISO string to the value a `datetime-local` input expects, in the viewer's local time. */
export function fromIsoToLocalInput(iso: string | null | undefined): string {
  const date = parse(iso);
  if (!date) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "in 3 days", "2 hours ago": short relative time for deadlines. */
export function relativeTime(iso: string | null | undefined, now: Date = new Date()): string {
  const date = parse(iso);
  if (!date) return MISSING;
  const diffMs = date.getTime() - now.getTime();
  const abs = Math.abs(diffMs);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  let text: string;
  if (abs < hour) text = `${Math.max(1, Math.round(abs / minute))} min`;
  else if (abs < day) text = `${Math.round(abs / hour)} h`;
  else text = `${Math.round(abs / day)} d`;
  return diffMs >= 0 ? `in ${text}` : `${text} ago`;
}
