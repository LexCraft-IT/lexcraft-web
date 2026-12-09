import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { workService } from '../../../services/workService';
import { addDaysToIsoDate, formatDateForDisplay } from '../../../utils/dateUtils';
import { memberName, type WorkEvent } from '../../../types/work';
import { countdown } from '../planner/taskDates';
import { WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { useWorkLoad } from './WorkAgendaRead';
import { WorkHeading } from './WorkHeading';
import { usePracticeNames } from './usePracticeNames';
import { EVENT_TYPE_LABEL, WORK_PATH } from './workLabels';
import { COUNT_PILL, DEADLINE_TONE, META } from './workStyles';
import { openWorkEvent } from './workStore';
import { answering } from './useWorkAgenda';

const WEEK = 7;
/** Rows a list of the Quadro draws before it leaves the rest to the agenda. */
const LATE_ROWS = 5;
const WEEK_ROWS = 8;

const byDate = (a: WorkEvent, b: WorkEvent) => (a.effectiveDate as string).localeCompare(b.effectiveDate as string) || (a.time ?? '').localeCompare(b.time ?? '');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** A box of the Quadro: its title, a link to the view it summarises, and what it counts, once, beside it. */
function Panel({ title, to, aside, children, className, ...rest }: { title: string; to: string; aside?: ReactNode; children: ReactNode; className?: string; 'data-quadro'?: string }) {
  return (
    <Card className={cn('p-5 pt-3', className)} {...rest}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h3 className="font-serif text-lg font-medium text-ink-900 dark:text-ink-50">
          <Link to={to} className="inline-flex min-h-11 items-center gap-1 rounded-md hover:underline">
            {title}
            <ChevronRight size={14} aria-hidden />
          </Link>
        </h3>
        {aside && <p className={cn('text-sm', META)}>{aside}</p>}
      </div>
      {children}
    </Card>
  );
}

/** One row of a list on the Quadro: opens the event's sheet; the practice by its name, never its code. */
function QuadroRow({ event, today, practice }: { event: WorkEvent; today: string; practice: string }) {
  const day = event.effectiveDate;
  const count = day ? countdown(day, today) : null;
  return (
    <li className="flex flex-wrap items-center gap-x-3 border-t border-slate-200 first:border-t-0 dark:border-slate-800">
      <Button
        variant="quiet"
        size="lg"
        onClick={() => openWorkEvent(event.code)}
        className="h-auto min-h-11 min-w-0 flex-1 basis-48 flex-col items-start justify-center gap-0 rounded-lg px-2 py-1.5 text-left"
      >
        <span className="text-sm font-medium text-ink-900 dark:text-ink-50">{event.title}</span>
        <span className={cn('flex flex-wrap items-baseline gap-x-2 text-xs font-normal', META)}>
          {EVENT_TYPE_LABEL[event.type]} · {practice}
          {event.peremptory && <span className="font-medium text-amber-800 dark:text-amber-300">Perentorio</span>}
        </span>
      </Button>
      <span className="flex items-center gap-2">
        <span className={META}>{day ? formatDateForDisplay(day) : 'Senza data'}{event.time ? ` ore ${event.time}` : ''}</span>
        {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
      </span>
    </li>
  );
}

/** A row of today's list, in the dark card: the hour when it has one (the untimed ones sit under one «Giornata»). */
function TodayRow({ event, practice }: { event: WorkEvent; practice: string }) {
  return (
    <li className="border-t border-ink-700 first:border-t-0">
      <Button
        variant="quiet"
        size="lg"
        onClick={() => openWorkEvent(event.code)}
        className="h-auto min-h-11 w-full justify-start gap-3 px-1 py-2 text-left text-ink-50 hover:bg-ink-800 hover:text-ink-50 dark:hover:bg-ink-700"
      >
        {event.time && <span className="w-12 shrink-0 text-xs font-normal tabular-nums text-ink-300">{event.time}</span>}
        <span className="min-w-0 font-normal">
          <span className="block text-sm font-medium">{event.title}</span>
          <span className="block text-xs text-ink-300">{EVENT_TYPE_LABEL[event.type]} · {practice}</span>
        </span>
      </Button>
    </li>
  );
}

/**
 * The Quadro (v4.1), from what `/api/work` answers today. Each box is as tall as what it holds and says a thing once:
 * «Oggi» (with the count of what is late and of the alarms, which link to their views), «In ritardo» and the next
 * seven days as lists, and the load per person beside them. A box with nothing to say is not drawn, and the two columns
 * are independent stacks, so a short one never leaves an empty cell. No hours, no amounts, no contacts, no documents:
 * those need backend that does not exist (B3, B1, B2), so they are not drawn. A practice is its name, not its code.
 */
export function WorkQuadroView() {
  const week = useWorkLoad(() => workService.weekView(), 'quadro-week');
  const open = useWorkLoad(() => workService.listEvents().then((all) => all.filter((event) => event.open)), 'quadro-open');
  const { name } = usePracticeNames();
  const today = week.data?.today ?? '';
  const view = useMemo(() => {
    const data = week.data;
    if (!data) return null;
    const last = addDaysToIsoDate(data.today, WEEK - 1);
    const events = data.events.filter((event) => event.open);
    const dated = events.filter((event) => event.effectiveDate !== null);
    const onToday = events.filter((event) => event.effectiveDate === data.today);
    const timed = onToday.filter((event) => event.time).sort((a, b) => (a.time as string).localeCompare(b.time as string));
    const allDay = onToday.filter((event) => !event.time);
    const late = dated.filter((event) => (event.effectiveDate as string) < data.today).sort(byDate);
    const coming = dated.filter((event) => (event.effectiveDate as string) > data.today && (event.effectiveDate as string) <= last).sort(byDate);
    return { onToday, timed, allDay, late, coming, alarms: events.filter((event) => event.alarm).length };
  }, [week.data]);
  const load = useMemo(() => {
    // By the member who answers for each open event (its own, or its practice's); '' is nobody.
    const byPerson = new Map<string, { name: string; n: number }>();
    for (const event of open.data ?? []) {
      const who = answering(event);
      const key = who?.id ?? '';
      byPerson.set(key, { name: memberName(who) ?? '', n: (byPerson.get(key)?.n ?? 0) + 1 });
    }
    return [...byPerson.entries()].map(([id, { name, n }]) => [id, name, n] as const).sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1]));
  }, [open.data]);
  const top = load.reduce((max, [, , n]) => Math.max(max, n), 1);

  return (
    <div className="grid gap-4">
      <WorkHeading title="Quadro" same />
      {week.failed && <WorkReadError onRetry={week.reload} />}
      {week.loading && !week.failed && <WorkLoading />}
      {view && (
        // Two columns of about the same height (Luca 4-12: no right column with one box alone): «Oggi» and the load on the
        // left, the late and the coming on the right. Under `lg` the wrappers vanish and `order` keeps the reading order.
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="contents min-w-0 lg:grid lg:gap-4">
            <Card data-quadro="oggi" className="order-1 border-transparent bg-ink-900 p-5 pt-3 text-ink-50 dark:bg-ink-800">
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <h3 className="font-serif text-lg font-medium">
                  <Link to={WORK_PATH.agenda} className="inline-flex min-h-11 items-center gap-1 rounded-md hover:underline">
                    Oggi · {formatDateForDisplay(today)} <ChevronRight size={14} aria-hidden />
                  </Link>
                </h3>
                <p className="text-sm text-ink-200">
                  {plural(view.onToday.length, 'scadenza o udienza', 'scadenze e udienze')}
                  {view.late.length > 0 && <> · <span className="font-medium text-red-300">{view.late.length} in ritardo</span></>}
                  {view.alarms > 0 && (
                    <> · <Link to={WORK_PATH.alarms} className="rounded-md underline-offset-2 hover:underline">{plural(view.alarms, 'avviso', 'avvisi')}</Link></>
                  )}
                </p>
              </div>
              {view.onToday.length === 0 ? (
                <p className="py-2 text-sm text-ink-200">Niente in scadenza né in udienza oggi.</p>
              ) : (
                <ul aria-label="Oggi" className="mt-1">
                  {view.timed.map((event) => <TodayRow key={event.code} event={event} practice={name(event.practice)} />)}
                  {view.allDay.length > 0 && (
                    <li role="presentation" className={cn('px-1 pb-1 text-xs font-semibold text-ink-300', view.timed.length > 0 ? 'border-t border-ink-700 pt-3' : 'pt-1')}>Giornata</li>
                  )}
                  {view.allDay.map((event) => <TodayRow key={event.code} event={event} practice={name(event.practice)} />)}
                </ul>
              )}
            </Card>

            {(
              <Panel data-quadro="carico" className="order-4" title="Carico per persona" to={WORK_PATH.agenda} aside={open.data ? `${open.data.length} eventi aperti` : undefined}>
                {open.failed && <WorkReadError onRetry={open.reload} />}
                {open.loading && !open.failed && <WorkLoading />}
                {open.data && load.length === 0 && <p className={cn('text-sm', META)}>Nessun evento aperto.</p>}
                {load.length > 0 && (
                  <ul aria-label="Eventi aperti per persona">
                    {load.map(([person, personName, n]) => (
                      <li key={person} className="grid min-h-11 grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2rem] items-center gap-3">
                        {person ? (
                          <Link to={WORK_PATH.person(person)} className="truncate text-sm text-ink-900 hover:underline dark:text-ink-50">{personName}</Link>
                        ) : (
                          <span className={cn('truncate text-sm', META)}>Senza responsabile</span>
                        )}
                        <span aria-hidden className="h-2 rounded-md bg-secondary">
                          <span className="block h-2 rounded-md bg-ink-500 dark:bg-ink-400" style={{ width: `${Math.round((n / top) * 100)}%` }} />
                        </span>
                        <span className="text-right text-sm font-medium tabular-nums text-ink-900 dark:text-ink-50">{n}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            )}
          </div>

          <div className="contents min-w-0 lg:grid lg:gap-4">
            {view.late.length === 0 ? (
              <p data-quadro="ritardo" className={cn('order-2 px-1 text-sm', META)}>Nessun evento in ritardo.</p>
            ) : (
              <Panel
                data-quadro="ritardo"
                className="order-2"
                title="In ritardo"
                to={WORK_PATH.alarms}
                aside={view.late.length > LATE_ROWS ? `Le prime ${LATE_ROWS} di ${view.late.length}` : undefined}
              >
                <ul aria-label="In ritardo">
                  {view.late.slice(0, LATE_ROWS).map((event) => <QuadroRow key={event.code} event={event} today={today} practice={name(event.practice)} />)}
                </ul>
              </Panel>
            )}

            {view.coming.length > 0 ? (
              <Panel
                data-quadro="prossimi"
                className="order-3"
                title="Prossimi 7 giorni"
                to={WORK_PATH.agenda}
                aside={[
                  [view.coming.filter((event) => event.type === 'deadline').length, 'termine', 'termini'],
                  [view.coming.filter((event) => event.type === 'hearing').length, 'udienza', 'udienze'],
                ].filter(([n]) => n as number > 0).map(([n, one, many]) => plural(n as number, one as string, many as string)).join(' · ')}
              >
                <ul aria-label="Prossimi 7 giorni">
                  {view.coming.slice(0, WEEK_ROWS).map((event) => <QuadroRow key={event.code} event={event} today={today} practice={name(event.practice)} />)}
                </ul>
              </Panel>
            ) : (
              <p data-quadro="prossimi" className={cn('order-3 px-1 text-sm', META)}>Nessun termine né udienza nei prossimi 7 giorni.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
