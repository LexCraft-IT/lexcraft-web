import { daysBetween } from '../planner/taskDates';
import type { WorkEvent } from '../../../types/work';
import { TERM_NEAR_DAYS } from './term';

const utcDay = (day: string) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const weekday = new Intl.DateTimeFormat('it-IT', { weekday: 'long', timeZone: 'UTC' });
const dayMonth = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const weekdayDayMonth = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const full = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * A day as the title of its group in Work's Agenda (rifinitura 2: «i giorni sono i titoli»): «Oggi» and «Domani» with
 * the day in full beside them («lunedì 14 dicembre»), any other day by its weekday («Mercoledì») with its date («16
 * dicembre»). The planner's own short form («Oggi · lun 14», `blockHeading`) stays Learn's and the Forum's.
 */
export function dayTitle(day: string, today: string): { title: string; second: string } {
  const offset = daysBetween(today, day);
  if (offset === 0) return { title: 'Oggi', second: weekdayDayMonth.format(utcDay(day)) };
  if (offset === 1) return { title: 'Domani', second: weekdayDayMonth.format(utcDay(day)) };
  return { title: capitalise(weekday.format(utcDay(day))), second: dayMonth.format(utcDay(day)) };
}

/**
 * The Agenda's sentence over «Oggi»: the day in full, then the open hearings and terms the week's view carries — the ones
 * past, and the ones from today to seven days on (R10's «near»). «Lunedì 14 dicembre 2026. Udienze e termini: 1 scaduto,
 * 2 entro sette giorni.» It names what it counts: the tasks below («Termini scaduti» of the planner, a task past its due
 * day) are not in it, so it never says «nothing» of them. An event with no date is neither.
 *
 * `/views/week` carries the events of the core's windows (`hearingDays`, `otherDays`: 14 and 30 days, never under seven
 * today): if they ever went under seven, this would count fewer than there are.
 */
export function agendaSentence(events: readonly WorkEvent[], today: string): string {
  const left = events.filter((event) => event.open && event.effectiveDate !== null).map((event) => daysBetween(today, event.effectiveDate as string));
  const overdue = left.filter((n) => n < 0).length;
  const near = left.filter((n) => n >= 0 && n <= TERM_NEAR_DAYS).length;
  const parts = [overdue > 0 ? `${overdue} ${overdue === 1 ? 'scaduto' : 'scaduti'}` : '', near > 0 ? `${near} entro sette giorni` : ''].filter(Boolean);
  return `${capitalise(full.format(utcDay(today)))}. ${parts.length > 0 ? `Udienze e termini: ${parts.join(', ')}.` : 'Nessuna udienza o termine entro sette giorni.'}`;
}
