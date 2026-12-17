export const moods = [
  { id: 'calm', label: 'Спокійно', about: 'спокійно' },
  { id: 'love', label: 'Закохано', about: 'закохано' },
  { id: 'happy', label: 'Радісно', about: 'радісно' },
  { id: 'miss', label: 'Сумую', about: 'сумує за тобою' },
  { id: 'tired', label: 'Втомлено', about: 'втомлено' },
  { id: 'sad', label: 'Невесело', about: 'невесело' },
] as const;

export type NudgeKind = 'miss' | 'hug' | 'think';

export const nudgeCopy: Record<NudgeKind, { button: string; sent: (partner: string) => string; push: (me: string) => string; got: (who: string) => string }> = {
  miss: {
    button: 'Сумую',
    sent: (p) => `${p} отримає: «Сумую за тобою»`,
    push: (m) => `${m} сумує за тобою`,
    got: (w) => `${w} сумує за тобою`,
  },
  hug: {
    button: 'Обійняти',
    sent: (p) => `${p} отримає твої обійми`,
    push: (m) => `${m} обіймає тебе`,
    got: (w) => `${w} надсилає обійми`,
  },
  think: {
    button: 'Думаю про тебе',
    sent: (p) => `${p} отримає: «Думаю про тебе»`,
    push: (m) => `${m} думає про тебе`,
    got: (w) => `${w} думає про тебе`,
  },
};

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return 'Доброї ночі';
  if (h < 12) return 'Доброго ранку';
  if (h < 18) return 'Добрий день';
  return 'Добрий вечір';
}

export function timeAgo(iso: string, now = new Date()): string {
  const min = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'щойно';
  if (min < 60) return `${min} хв тому`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} год тому`;
  const d = Math.round(h / 24);
  return `${d} дн. тому`;
}

/** YYYY-MM-DD in a time zone. */
export function dayIn(tz: string | null | undefined, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
