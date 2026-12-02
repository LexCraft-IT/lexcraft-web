import { useState } from 'react';
import { cn } from '../../../lib/utils';
import { Z_INDEX } from '../../../constants/zIndex';
import { FOCUS_RING } from '../studia/progress/tokens';
import { addDaysToIsoDate } from '../../../utils/dateUtils';
import type { WorkWeekView } from '../../../types/work';
import { scrollParentOf } from '../practice/practiceView';
import { blockHeading, longDay, stripDay } from '../planner/taskDates';
import { WorkBlock, WorkEventList } from './WorkAgendaLoad';

const DAYS = 7;

/**
 * The week as the server answers it (`GET /views/week`: no day can be asked, it is always counted from the server's
 * day): a sticky strip of the seven days from today, one block per day, the dates already past or missing first (they
 * are what needs a look) and what falls later within the server's window at the end.
 */
export function WorkAgendaWeek({ view }: { view: WorkWeekView }) {
  const { today, events } = view;
  const days = Array.from({ length: DAYS }, (_, i) => addDaysToIsoDate(today, i));
  const last = days[DAYS - 1];
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = chosen && days.includes(chosen) ? chosen : today;
  const urgent = events.filter((event) => event.effectiveDate === null || event.effectiveDate < today);
  const later = events.filter((event) => event.effectiveDate !== null && event.effectiveDate > last);
  const on = (day: string) => events.filter((event) => event.effectiveDate === day);
  const select = (day: string) => {
    setChosen(day);
    // The scroller alone moves (as the planner's «Prossimi giorni»), so the block stops under the sticky strip.
    requestAnimationFrame(() => {
      const block = document.getElementById(`work-day-${day}`);
      const scroller = block && scrollParentOf(block);
      if (!block || !scroller) return;
      const strip = document.querySelector<HTMLElement>('[data-work-strip]');
      const clear = (strip ? (parseFloat(getComputedStyle(strip).top) || 0) + strip.offsetHeight : 0) + 12;
      const top = block.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - clear;
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
      scroller.scrollTo?.({ top: Math.max(0, top), behavior: still ? 'auto' : 'smooth' });
    });
  };
  return (
    <div className="grid gap-4">
      <div data-work-strip className={cn('sticky top-[var(--phone-bar-offset,0px)] md:top-[calc(var(--phone-bar-offset,0px)+3.09375rem)] -mx-1 bg-slate-50 px-1 dark:bg-slate-950', Z_INDEX.sticky)}>
        <ol aria-label={`Giorni da ${longDay(days[0], today)} a ${longDay(last, today)}`} className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800">
          {days.map((day) => {
            const { weekday, date } = stripDay(day);
            const count = on(day).length;
            return (
              <li key={day} className="min-w-0">
                {/* bare-button: a day of the strip, its weekday over its count (as the planner's). */}
                <button
                  type="button"
                  aria-pressed={day === selected}
                  aria-current={day === today ? 'date' : undefined}
                  aria-label={`${longDay(day, today)}${day === today ? ', oggi' : ''}${count > 0 ? `, ${count === 1 ? '1 evento' : `${count} eventi`}` : ''}`}
                  onClick={() => select(day)}
                  className={cn(
                    'relative flex min-h-[44px] w-full flex-col items-center justify-center rounded-t-md px-0.5 text-xs leading-tight text-slate-700 hover:bg-slate-100 sm:text-sm dark:text-slate-300 dark:hover:bg-slate-800',
                    day === today && 'font-semibold text-slate-900 dark:text-slate-50',
                    FOCUS_RING,
                  )}
                >
                  <span className="whitespace-nowrap">
                    <span className="max-[359px]:sr-only">{weekday} </span>
                    <span className="tabular-nums">{date}</span>
                  </span>
                  <span aria-hidden className={cn('text-[11px] font-medium leading-none tabular-nums text-slate-600 dark:text-slate-400', count === 0 && 'invisible')}>{count}</span>
                  {day === selected && <span aria-hidden className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary-700 dark:bg-primary-300" />}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      {urgent.length > 0 && (
        <WorkBlock id="work-day-urgent" heading="Da guardare subito" count={urgent.length}>
          <WorkEventList label="Date passate o mancanti" events={urgent} today={today} />
        </WorkBlock>
      )}
      {days.map((day) => (
        <WorkBlock key={day} id={`work-day-${day}`} heading={blockHeading(day, today)} count={on(day).length}>
          {on(day).length > 0 && <WorkEventList label={longDay(day, today)} events={on(day)} today={today} />}
        </WorkBlock>
      ))}
      {later.length > 0 && (
        <WorkBlock id="work-day-later" heading="Più avanti" count={later.length}>
          <WorkEventList label="Più avanti" events={later} today={today} />
        </WorkBlock>
      )}
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Si mostrano le udienze dei prossimi {view.hearingDays} giorni e le altre scadenze dei prossimi {view.otherDays}, con ciò che è scaduto o senza data.
      </p>
    </div>
  );
}
