import type { WorkEvent } from '../../../types/work';

/**
 * The proceeding's events by date (W12, they were in the order of their codes): the open ones first, those without a
 * date after them, then the closed and postponed, the latest first — what is still to do before what is history.
 */
export function byDateOpenFirst(events: readonly WorkEvent[]): WorkEvent[] {
  const open = events.filter((event) => event.open);
  const closed = events.filter((event) => !event.open);
  const day = (event: WorkEvent) => event.effectiveDate ?? '';
  // On one day, by the hour (a hearing at 9 before one at 15), then by code, so the order never moves.
  const hour = (event: WorkEvent) => event.time ?? '';
  open.sort((a, b) => (day(a) === '' ? 1 : 0) - (day(b) === '' ? 1 : 0) || day(a).localeCompare(day(b)) || hour(a).localeCompare(hour(b)) || a.code.localeCompare(b.code));
  closed.sort((a, b) => day(b).localeCompare(day(a)) || hour(b).localeCompare(hour(a)) || b.code.localeCompare(a.code));
  return [...open, ...closed];
}
