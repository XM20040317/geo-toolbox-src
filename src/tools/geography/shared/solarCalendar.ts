import { MILLIS_PER_DAY, solarLongitude } from './solar';

// A representative non-leap year. The four marked dates use ideal solar-term longitudes.
const year = 2025;
const start = Date.UTC(year, 0, 1);
export const dayOfYear = (month: number, day: number) => (Date.UTC(year, month - 1, day) - start) / MILLIS_PER_DAY + 1;
export const solarTerms = [
  { label: '春分', month: 3, day: dayOfYear(3, 20), longitude: 0 },
  { label: '夏至', month: 6, day: dayOfYear(6, 21), longitude: 90 },
  { label: '秋分', month: 9, day: dayOfYear(9, 22), longitude: 180 },
  { label: '冬至', month: 12, day: dayOfYear(12, 21), longitude: 270 },
] as const;

export function dateText(day: number) {
  const date = new Date(start + (day - 1) * MILLIS_PER_DAY);
  return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`;
}

export function teachingLongitude(day: number) {
  return solarTerms.find((term) => term.day === day)?.longitude
    ?? solarLongitude(start + (day - 0.5) * MILLIS_PER_DAY);
}
