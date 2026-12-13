import type { MeasureAuthority } from '../../../types/measures';

/** The first year each authority's list holds; the route refuses a day before it, or after today (core `FIRST_YEAR`). */
export const AUTHORITY_FIRST_YEAR: Record<MeasureAuthority, number> = { garante_privacy: 1997, consob: 1974 };

/**
 * The days an authority's site is asked for, from the years kept: the first day of the first year, not before the
 * authority began; the last day of the last year, not after today (Rome). `outside` when no day of the range can hold
 * one of its measures: the answer is none, and the site is not asked.
 */
export function measureDays(autorita: MeasureAuthority, dal: number | undefined, al: number | undefined, today: string): { dal?: string; al?: string; outside: boolean } {
  const first = AUTHORITY_FIRST_YEAR[autorita];
  if (al !== undefined && al < first) return { outside: true };
  const from = dal !== undefined && dal > first ? `${dal}-01-01` : undefined;
  const lastDay = al !== undefined ? `${al}-12-31` : undefined;
  const to = lastDay !== undefined ? (lastDay > today ? today : lastDay) : undefined;
  return { dal: from, al: to, outside: false };
}
