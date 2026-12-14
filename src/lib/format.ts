/** The API returns `local` strings as dd/MM/yyyy HH:mm:ss in the site's timezone. */
export function parseLocal(local: string): Date {
  const [datePart, timePart = '00:00:00'] = local.split(' ');
  const [d, m, y] = datePart.split('/').map(Number);
  const [hh, mm, ss] = timePart.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, ss);
}

export function hourLabel(local: string): string {
  const [, timePart = ''] = local.split(' ');
  return timePart.slice(0, 5);
}

export function clockLabel(local: string | null): string {
  if (!local) return '--';
  const [, timePart = ''] = local.split(' ');
  const [hh, mm] = timePart.split(':').map(Number);
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${suffix}`;
}

/** Dwell comes back in minutes; the design shows it as mm:ss. */
export function dwellLabel(minutes: number | null): string {
  if (minutes === null || Number.isNaN(minutes)) return '--';
  const total = Math.round(minutes * 60);
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  if (hh > 0) return `${hh}h ${String(mm).padStart(2, '0')}m`;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function dwellClock(minutes: number): string {
  const total = Math.round(minutes * 60);
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  if (hh > 0) return `${String(hh).padStart(2, '0')}h ${String(mm).padStart(2, '0')}m ${String(ss).padStart(2, '0')}s`;
  return `${String(mm).padStart(2, '0')}min ${String(ss).padStart(2, '0')}sec`;
}

export function countLabel(value: number): string {
  return value.toLocaleString('en-IN');
}

export function percentChange(current: number, previous: number): { text: string; direction: 'up' | 'down' | 'flat' } {
  if (previous <= 0 && current <= 0) return { text: 'No change from yesterday', direction: 'flat' };
  if (previous <= 0) return { text: 'New activity today', direction: 'up' };
  const delta = ((current - previous) / previous) * 100;
  const rounded = Math.abs(delta) < 0.05 ? 0 : Math.round(delta);
  if (rounded === 0) return { text: 'Same as yesterday', direction: 'flat' };
  return {
    text: `${Math.abs(rounded)}% ${rounded > 0 ? 'More' : 'Less'} than yesterday`,
    direction: rounded > 0 ? 'up' : 'down',
  };
}

/** dd/MM/yyyy for a Date, matching the API's own local date format. */
export function localDateKey(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function toInputDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function fromInputDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

export function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

export function prettyDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * The API buckets by the site's own timezone, so a "day" has to be that site's
 * day, not the browser's. These helpers convert a calendar date into the UTC
 * millisecond range for midnight to midnight in a given IANA zone.
 */
export function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(new Date(utcMs))) parts[part.type] = part.value;
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - utcMs;
}

export function zonedDayBounds(day: Date, timeZone: string): { from: number; to: number } {
  const wallClock = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0);
  // Two passes settle the offset on either side of a daylight-saving change.
  const firstOffset = zoneOffsetMs(wallClock, timeZone);
  const from = wallClock - firstOffset;
  const settledOffset = zoneOffsetMs(from, timeZone);
  const start = wallClock - settledOffset;
  return { from: start, to: start + 86_400_000 - 1 };
}
