import type { TranslationKey } from './translations';

export type Translate = (key: TranslationKey) => string;

/** Puts values into a sentence: fill('Locker #{number}', { number: '10' }) gives 'Locker #10'. */
export function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder: string, name: string) => values[name] ?? placeholder);
}

/** 150 minutes becomes "2 Hrs 30 Min" (or the Hindi words), however the language orders its units. */
export function formatDuration(totalMinutes: number, t: Translate): string {
  if (!Number.isSafeInteger(totalMinutes) || totalMinutes < 0) {
    throw new RangeError('A duration must be a whole number of minutes that is not negative');
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? t('unitHour') : t('unitHours')}`);
  if (minutes > 0) parts.push(`${minutes} ${t('unitMinutes')}`);
  return parts.length > 0 ? parts.join(' ') : `0 ${t('unitHours')}`;
}

const CLOCK = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

/** Indian time like "10:00 AM", whatever time zone the kiosk computer happens to be set to. */
export function formatClockTime(date: Date): string {
  const parts = CLOCK.formatToParts(date);
  const pick = (type: Intl.DateTimeFormatPartTypes): string => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('hour')}:${pick('minute')} ${pick('dayPeriod').toUpperCase()}`;
}
