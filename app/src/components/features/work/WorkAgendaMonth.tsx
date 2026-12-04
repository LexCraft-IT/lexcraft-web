import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { PLACE_CHANGE, VIEW_SHIFT } from '../../../lib/motion';
import { prefersReducedMotion } from '../../../features/sections/sectionTransition';
import { Button } from '../../ui/Button';
import { FOCUS_RING } from '../studia/progress/tokens';
import type { EventType, WorkEvent, WorkMonthView } from '../../../types/work';
import { longDay } from '../planner/taskDates';
import { WorkEventList } from './WorkAgendaLoad';
import { TaskList } from '../planner/TaskList';
import type { Optimistic } from '../planner/taskActions';

const KIND: Record<EventType, [string, string]> = { hearing: ['udienza', 'udienze'], deadline: ['termine', 'termini'], check: ['verifica', 'verifiche'] };
const MONTHS = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const WEEKDAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];

/** «1 udienza, 2 termini», in the fixed order of the kinds. */
function kinds(events: WorkEvent[]): string[] {
  return (Object.keys(KIND) as EventType[]).flatMap((type) => {
    const n = events.filter((event) => event.type === type).length;
    return n > 0 ? [`${n} ${KIND[type][n === 1 ? 0 : 1]}`] : [];
  });
}

/** «2 compiti», or nothing. */
const taskCount = (n: number): string[] => (n > 0 ? [`${n} ${n === 1 ? 'compito' : 'compiti'}`] : []);

/** The month before or after the one starting at `first`, as `AAAA-MM`. */
const shiftMonth = (first: string, by: number) => {
  const d = new Date(Date.UTC(Number(first.slice(0, 4)), Number(first.slice(5, 7)) - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};

/**
 * A month coming in (Luca 4 Dec 2026: the change of month was ugly — the grid vanished for a read, then another stood in
 * its place): the new one fades in sliding `VIEW_SHIFT` px from the side it lies on, in `PLACE_CHANGE`'s 180 ms. Only a
 * fade under reduced motion; none the first time it is drawn.
 */
function MonthEnter({ month, direction, className, children }: { month: string; direction: number; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = box.current;
    if (first.current) { first.current = false; return undefined; }
    if (!el || typeof el.animate !== 'function') return undefined;
    const from = prefersReducedMotion() ? 'none' : `translateX(${direction * VIEW_SHIFT}px)`;
    const coming = el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], PLACE_CHANGE);
    return () => coming.cancel();
    // Only a new month animates: the direction is read at that change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);
  return <div ref={box} className={className}>{children}</div>;
}

/**
 * The month (`GET /views/month`: 42 days from the first). One list of days: a calendar grid from `md` (the first day under
 * its weekday), on a phone only the days with events, and today. A day chosen shows its events under the grid.
 */
export function WorkAgendaMonth({ view, onMonth, direction = 1, optimistic }: { view: WorkMonthView; onMonth: (month: string) => void; /** Which way the month moved: 1 later, -1 earlier. */ direction?: number; /** How the tasks listed under a day hide while a tick travels. */ optimistic: Optimistic }) {
  const { today, first, days } = view;
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = days.find((day) => day.date === chosen) ?? days.find((day) => day.date === today) ?? days.find((day) => day.events.length > 0 || day.tasks.length > 0) ?? days[0];
  const column = ((new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const title = MONTHS.format(new Date(`${first}T00:00:00Z`));
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2">
        <Button variant="secondary" aria-label="Mese precedente" icon={<ChevronLeft size={18} aria-hidden />} onClick={() => onMonth(shiftMonth(first, -1))}>{null}</Button>
        <MonthEnter month={first} direction={direction} className="min-w-0 flex-1">
          <h3 className="text-center text-base font-semibold capitalize text-ink-900 dark:text-ink-50">{title}</h3>
        </MonthEnter>
        <Button variant="secondary" aria-label="Mese successivo" icon={<ChevronRight size={18} aria-hidden />} onClick={() => onMonth(shiftMonth(first, 1))}>{null}</Button>
      </div>
      <MonthEnter month={first} direction={direction} className="grid gap-3">
      <p className="hidden grid-cols-7 gap-1 text-center text-xs text-slate-600 md:grid dark:text-slate-300" aria-hidden>
        {WEEKDAYS.map((name) => <span key={name}>{name}</span>)}
      </p>
      <ol aria-label={`Giorni di ${title}`} className="grid gap-1 md:grid-cols-7">
        {days.map((day, index) => {
          const summary = [...kinds(day.events), ...taskCount(day.tasks.length)];
          const idle = day.events.length === 0 && day.tasks.length === 0 && day.date !== today;
          const dayNumber = Number(day.date.slice(8, 10));
          return (
            <li key={day.date} style={index === 0 ? ({ '--col': column } as React.CSSProperties) : undefined} className={cn('min-w-0', index === 0 && 'md:[grid-column-start:var(--col)]', idle && 'max-md:hidden')}>
              {/* bare-button: a day of the calendar, its number and what it holds. */}
              <button
                type="button"
                aria-pressed={day.date === selected.date}
                aria-current={day.date === today ? 'date' : undefined}
                aria-label={`${longDay(day.date, today)}${day.date === today ? ', oggi' : ''}${summary.length ? `: ${summary.join(', ')}` : ': niente in programma'}`}
                onClick={() => setChosen(day.date)}
                className={cn(
                  'flex min-h-[44px] w-full items-center gap-2 border px-2 py-1 text-left text-sm transition-[background-color,border-color,box-shadow] duration-(--dur-pop) ease-out motion-reduce:transition-none md:min-h-24 md:flex-col md:items-start md:justify-start',
                  // The day chosen stays marked (tint and border); the others answer the pointer.
                  day.date === selected.date
                    ? 'border-primary-700 bg-primary-50 dark:border-primary-300 dark:bg-primary-950/40'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-100/70 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/50',
                  day.date.slice(0, 7) !== first.slice(0, 7) ? 'text-slate-500 dark:text-slate-300' : 'text-slate-900 dark:text-slate-50',
                  day.date === today && 'font-semibold',
                  FOCUS_RING,
                )}
              >
                <span className="tabular-nums"><span className="md:hidden">{longDay(day.date, today)}</span><span className="max-md:hidden">{dayNumber}</span></span>
                <span className="flex min-w-0 flex-wrap gap-x-2 text-xs font-normal text-slate-700 dark:text-slate-200" aria-hidden>
                  {summary.map((text) => <span key={text}>{text}</span>)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      </MonthEnter>
      <section aria-labelledby="work-month-day" className="grid gap-1">
        <h4 id="work-month-day" className="text-base font-semibold text-ink-900 dark:text-ink-50">{longDay(selected.date, today)}</h4>
        {/* The chosen day's events and tasks are read when they change. */}
        <div aria-live="polite" className="grid gap-3">
          {selected.events.length > 0 && <WorkEventList label={`Eventi del ${longDay(selected.date, today)}`} events={selected.events} today={today} />}
          {selected.tasks.length > 0 && <TaskList label={`Compiti del ${longDay(selected.date, today)}`} tasks={selected.tasks} today={today} optimistic={optimistic} dayShown={selected.date} />}
          {selected.events.length === 0 && selected.tasks.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">Niente in programma.</p>}
        </div>
      </section>
    </div>
  );
}
