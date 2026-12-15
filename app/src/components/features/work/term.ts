import { daysBetween } from '../planner/taskDates';

/**
 * How far a term is, in three tones (R10, G-817): red once it is past, amber from today to seven days on, plain beyond.
 * `done` is a term kept; `none` a practice with nothing to wait for. The words count days from the server's `today`,
 * never from the browser's clock, and nothing here computes a term: it counts to the day written.
 */
export type TermTone = 'overdue' | 'near' | 'later' | 'done' | 'none';

/** The week of work: a term within it asks for a look (R10). */
export const TERM_NEAR_DAYS = 7;

export interface Term {
  text: string;
  tone: TermTone;
  /** Whole days from today; negative once past, null with no day. */
  daysLeft: number | null;
}

export function termOf(day: string | null | undefined, today: string): Term {
  if (!day || !today) return { text: 'nessun termine', tone: 'none', daysLeft: null };
  const left = daysBetween(today, day);
  if (left < 0) return { text: `scaduto da ${-left} ${left === -1 ? 'giorno' : 'giorni'}`, tone: 'overdue', daysLeft: left };
  const text = left === 0 ? 'oggi' : left === 1 ? 'domani' : `tra ${left} giorni`;
  return { text, tone: left <= TERM_NEAR_DAYS ? 'near' : 'later', daysLeft: left };
}

const utcDay = (day: string) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))));
const monthShort = new Intl.DateTimeFormat('it-IT', { month: 'short', timeZone: 'UTC' });
const weekdayDayMonth = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const weekdayDayMonthYear = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fullDay = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The two lines of a day's block: «17» over «dic». */
export function dayBlockParts(day: string): { date: string; month: string } {
  return { date: String(Number(day.slice(8, 10))), month: monthShort.format(utcDay(day)).replace(/\./g, '') };
}

/** A term's day on a row: «gio 17 dic», with the year when it is not today's («mar 5 gen 2027»). */
export function termDay(day: string, today: string): string {
  const format = !today || day.slice(0, 4) === today.slice(0, 4) ? weekdayDayMonth : weekdayDayMonthYear;
  return format.format(utcDay(day)).replace(/\./g, '');
}

/** The day in full, for a title and a screen reader: «giovedì 17 dicembre 2026». */
export function termDayLong(day: string): string {
  return fullDay.format(utcDay(day));
}

/** A time as the page writes it: «9:30» from «09:30». */
export function termTime(time: string | null | undefined): string {
  if (!time) return '';
  const [hours, minutes] = time.split(':');
  return `${Number(hours)}:${minutes ?? '00'}`;
}
