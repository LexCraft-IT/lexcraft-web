import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { FOCUS_RING } from '../studia/progress/tokens';
import type { EventType, WorkEvent, WorkMonthView } from '../../../types/work';
import { longDay } from '../planner/taskDates';
import { WorkEventList } from './WorkAgendaLoad';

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

/** The month before or after the one starting at `first`, as `AAAA-MM`. */
const shiftMonth = (first: string, by: number) => {
  const d = new Date(Date.UTC(Number(first.slice(0, 4)), Number(first.slice(5, 7)) - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};

/**
 * The month (`GET /views/month`: 42 days from the first). One list of days: a calendar grid from `md` (the first day under
 * its weekday), on a phone only the days with events, and today. A day chosen shows its events under the grid.
 */
export function WorkAgendaMonth({ view, onMonth }: { view: WorkMonthView; onMonth: (month: string) => void }) {
  const { today, first, days } = view;
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = days.find((day) => day.date === chosen) ?? days.find((day) => day.date === today) ?? days.find((day) => day.events.length > 0) ?? days[0];
  const column = ((new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const title = MONTHS.format(new Date(`${first}T00:00:00Z`));
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2">
        <Button variant="secondary" aria-label="Mese precedente" icon={<ChevronLeft size={18} aria-hidden />} onClick={() => onMonth(shiftMonth(first, -1))}>{null}</Button>
        <h3 className="min-w-0 flex-1 text-center font-serif text-lg font-medium capitalize text-ink-900 dark:text-ink-50">{title}</h3>
        <Button variant="secondary" aria-label="Mese successivo" icon={<ChevronRight size={18} aria-hidden />} onClick={() => onMonth(shiftMonth(first, 1))}>{null}</Button>
      </div>
      <p className="hidden grid-cols-7 gap-1 text-center text-xs text-slate-600 md:grid dark:text-slate-400" aria-hidden>
        {WEEKDAYS.map((name) => <span key={name}>{name}</span>)}
      </p>
      <ol aria-label={`Giorni di ${title}`} className="grid gap-1 md:grid-cols-7">
        {days.map((day, index) => {
          const summary = kinds(day.events);
          const idle = day.events.length === 0 && day.date !== today;
          const dayNumber = Number(day.date.slice(8, 10));
          return (
            <li key={day.date} style={index === 0 ? ({ '--col': column } as React.CSSProperties) : undefined} className={cn('min-w-0', index === 0 && 'md:[grid-column-start:var(--col)]', idle && 'max-md:hidden')}>
              {/* bare-button: a day of the calendar, its number and what it holds. */}
              <button
                type="button"
                aria-pressed={day.date === selected.date}
                aria-current={day.date === today ? 'date' : undefined}
                aria-label={`${longDay(day.date, today)}${day.date === today ? ', oggi' : ''}${summary.length ? `: ${summary.join(', ')}` : ': nessun evento'}`}
                onClick={() => setChosen(day.date)}
                className={cn(
                  'flex min-h-[44px] w-full items-center gap-2 border px-2 py-1 text-left text-sm md:min-h-24 md:flex-col md:items-start md:justify-start',
                  day.date === selected.date ? 'border-primary-700 dark:border-primary-300' : 'border-slate-200 dark:border-slate-800',
                  day.date.slice(0, 7) !== first.slice(0, 7) ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-50',
                  day.date === today && 'font-semibold',
                  FOCUS_RING,
                )}
              >
                <span className="tabular-nums"><span className="md:hidden">{longDay(day.date, today)}</span><span className="max-md:hidden">{dayNumber}</span></span>
                <span className="flex min-w-0 flex-wrap gap-x-2 text-xs font-normal text-slate-700 dark:text-slate-300" aria-hidden>
                  {summary.map((text) => <span key={text}>{text}</span>)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <section aria-labelledby="work-month-day" className="grid gap-1">
        <h4 id="work-month-day" className="font-serif text-base font-medium text-ink-900 dark:text-ink-50">{longDay(selected.date, today)}</h4>
        {/* The chosen day's events are read when they change. */}
        <div aria-live="polite">
          {selected.events.length > 0
            ? <WorkEventList label={`Eventi del ${longDay(selected.date, today)}`} events={selected.events} today={today} />
            : <p className="text-sm text-slate-600 dark:text-slate-400">Nessun evento.</p>}
        </div>
      </section>
    </div>
  );
}
