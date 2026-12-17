const DAY = 86_400_000;

function utcMidnight(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Whole days since the relationship start date (YYYY-MM-DD). Never negative. */
export function daysTogether(startedOn: string, now: Date): number {
  const [y, m, d] = startedOn.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const diff = Math.floor((utcMidnight(now) - Date.UTC(y, m - 1, d)) / DAY);
  return Math.max(0, diff);
}

export type Countdown = { days: number; hours: number; minutes: number };

export function countdownParts(target: Date, now: Date): Countdown | null {
  const ms = target.getTime() - now.getTime();
  if (!(ms > 0)) return null;
  const totalMin = Math.floor(ms / 60_000);
  return {
    days: Math.floor(totalMin / 1440),
    hours: Math.floor((totalMin % 1440) / 60),
    minutes: totalMin % 60,
  };
}

/** HH:mm in the given IANA time zone, or an em dash if the zone is unknown. */
export function localTime(tz: string, now: Date): string {
  try {
    return new Intl.DateTimeFormat('uk-UA', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
  } catch {
    return '—';
  }
}

/** Day number since the couple was created, counted in UTC so both partners share it. */
export function coupleDayIndex(coupleCreatedAt: string, now: Date): number {
  const created = new Date(coupleCreatedAt);
  return Math.max(0, Math.floor((utcMidnight(now) - utcMidnight(created)) / DAY));
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
