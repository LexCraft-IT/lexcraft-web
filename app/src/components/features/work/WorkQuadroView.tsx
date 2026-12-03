import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Card } from '../../ui/Card';
import { workService } from '../../../services/workService';
import { addDaysToIsoDate, formatDateForDisplay } from '../../../utils/dateUtils';
import type { WorkEvent } from '../../../types/work';
import { countdown } from '../planner/taskDates';
import { WorkCode } from './WorkCode';
import { WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { useWorkLoad } from './WorkAgendaRead';
import { WorkHeading } from './WorkHeading';
import { EVENT_TYPE_LABEL, WORK_PATH } from './workLabels';
import { COUNT_PILL, DEADLINE_TONE, META } from './workStyles';
import { openWorkEvent } from './workStore';

const WEEK = 7;

/** A card's title, a link to the view it summarises (v4.1: «Termini della settimana ›»). */
function CardTitle({ to, children }: { to: string; children: string }) {
  return (
    <h3 className="text-sm font-semibold text-ink-900 dark:text-ink-50">
      <Link to={to} className="inline-flex min-h-11 items-center gap-1 rounded-md hover:underline">
        {children}
        <ChevronRight size={14} aria-hidden />
      </Link>
    </h3>
  );
}

/** A number as the v4.1 sets it: large, sans, with what it counts under it. */
function Figure({ value, children }: { value: number; children: React.ReactNode }) {
  return (
    <>
      <p className="font-sans text-4xl font-semibold tabular-nums leading-none text-ink-900 dark:text-ink-50">{value}</p>
      <p className={cn('mt-2 text-sm', META)}>{children}</p>
    </>
  );
}

/** One row of a list on the Quadro: opens the event's sheet. */
function QuadroRow({ event, today }: { event: WorkEvent; today: string }) {
  const day = event.effectiveDate;
  const count = day ? countdown(day, today) : null;
  return (
    <li className="flex flex-wrap items-center gap-x-3 border-t border-slate-200 first:border-t-0 dark:border-slate-800">
      <button
        type="button"
        // bare-button: a row of a card on the Quadro, its title over the kind and the practice (the card's own look).
        onClick={() => openWorkEvent(event.code)}
        className="flex min-h-11 min-w-0 flex-1 basis-48 flex-col items-start justify-center py-1.5 text-left"
      >
        <span className="text-sm font-medium text-ink-900 dark:text-ink-50">{event.title}</span>
        <span className={cn('flex items-baseline gap-2 text-xs', META)}>
          {EVENT_TYPE_LABEL[event.type]}
          <WorkCode code={event.practice} />
          {event.peremptory && <span className="font-medium text-amber-800 dark:text-amber-300">Perentorio</span>}
        </span>
      </button>
      <span className="flex items-center gap-2">
        <span className={META}>{day ? formatDateForDisplay(day) : 'Senza data'}{event.time ? ` ore ${event.time}` : ''}</span>
        {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
      </span>
    </li>
  );
}

/**
 * The Quadro (v4.1), from what `/api/work` answers today: «Oggi», «Termini della settimana», the week's hearings, the
 * alarms, the next deadlines and the load per person. No hours, no amounts, no contacts, no documents: those need
 * backend that does not exist (B3, B1, B2), so they are not drawn.
 */
export function WorkQuadroView() {
  const week = useWorkLoad(() => workService.weekView(), 'quadro-week');
  const open = useWorkLoad(() => workService.listEvents().then((all) => all.filter((event) => event.open)), 'quadro-open');
  const today = week.data?.today ?? '';
  const view = useMemo(() => {
    const data = week.data;
    if (!data) return null;
    const last = addDaysToIsoDate(data.today, WEEK - 1);
    const events = data.events.filter((event) => event.open);
    const onToday = events.filter((event) => event.effectiveDate === data.today);
    const late = events.filter((event) => event.effectiveDate !== null && event.effectiveDate < data.today);
    const inWeek = events.filter((event) => event.effectiveDate !== null && event.effectiveDate >= data.today && event.effectiveDate <= last);
    const deadlines = [...late, ...inWeek].filter((event) => event.type === 'deadline').sort((a, b) => (a.effectiveDate as string).localeCompare(b.effectiveDate as string));
    return {
      onToday,
      late,
      deadlines,
      lateDeadlines: late.filter((event) => event.type === 'deadline').length,
      deadlinesInWeek: inWeek.filter((event) => event.type === 'deadline').length,
      hearingsInWeek: inWeek.filter((event) => event.type === 'hearing').length,
      alarms: events.filter((event) => event.alarm).length,
    };
  }, [week.data]);
  const load = useMemo(() => {
    const byPerson = new Map<string, number>();
    for (const event of open.data ?? []) byPerson.set(event.responsible ?? '', (byPerson.get(event.responsible ?? '') ?? 0) + 1);
    return [...byPerson.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [open.data]);
  const top = load.reduce((max, [, n]) => Math.max(max, n), 1);

  return (
    <div className="grid gap-4">
      <WorkHeading title="Quadro" same />
      {week.failed && <WorkReadError onRetry={week.reload} />}
      {week.loading && !week.failed && <WorkLoading />}
      {view && (
        <>
          <Card data-quadro="oggi" className="grid gap-6 border-transparent bg-ink-900 p-6 text-ink-50 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] dark:bg-ink-800">
            <div className="flex flex-col justify-between gap-4">
              <h3 className="text-sm font-semibold">
                <Link to={WORK_PATH.agenda} className="inline-flex min-h-11 items-center gap-1 rounded-md hover:underline">
                  Oggi <ChevronRight size={14} aria-hidden />
                </Link>
              </h3>
              <div>
                <p className="font-sans text-6xl font-semibold tabular-nums leading-none">{view.onToday.length}</p>
                <p className="mt-2 text-sm text-ink-200">{view.onToday.length === 1 ? 'scadenza o udienza' : 'scadenze e udienze'}</p>
              </div>
              <p className="text-sm text-ink-200">
                {view.late.length > 0 ? <span className="font-medium text-red-300">{view.late.length} in ritardo o scaduti</span> : 'Nulla in ritardo'}
                {view.alarms > 0 && <> · {view.alarms} {view.alarms === 1 ? 'allarme' : 'allarmi'}</>}
              </p>
            </div>
            <ul aria-label="Oggi" className="self-center">
              {view.onToday.length === 0 && <li className="py-2 text-sm text-ink-200">Niente in scadenza né in udienza oggi.</li>}
              {view.onToday.slice(0, 4).map((event) => (
                <li key={event.code} className="border-t border-ink-700 first:border-t-0">
                  <button
                    type="button"
                    // bare-button: a row on the dark card of «Oggi», its time before the title.
                    onClick={() => openWorkEvent(event.code)}
                    className="grid min-h-11 w-full grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3 py-2 text-left"
                  >
                    <span className="text-xs tabular-nums text-ink-300">{event.time ?? 'Giornata'}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{event.title}</span>
                      <span className="block text-xs text-ink-300">{EVENT_TYPE_LABEL[event.type]} · {event.practice}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Card className="p-5" data-quadro="termini">
              <CardTitle to={WORK_PATH.agenda}>Termini della settimana</CardTitle>
              <Figure value={view.deadlinesInWeek}>
                nei prossimi 7 giorni
                {view.lateDeadlines > 0 && (
                  <> · <span className="font-medium text-red-800 dark:text-red-300">{view.lateDeadlines} {view.lateDeadlines === 1 ? 'scaduto' : 'scaduti'}</span></>
                )}
              </Figure>
            </Card>
            <Card className="p-5" data-quadro="udienze">
              <CardTitle to={WORK_PATH.agenda}>Udienze della settimana</CardTitle>
              <Figure value={view.hearingsInWeek}>nei prossimi 7 giorni</Figure>
            </Card>
            <Card className="p-5 sm:max-xl:col-span-2" data-quadro="allarmi">
              <CardTitle to={WORK_PATH.alarms}>Allarmi</CardTitle>
              <Figure value={view.alarms}>{view.alarms === 1 ? 'evento da guardare' : 'eventi da guardare'}</Figure>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Card className="p-5" data-quadro="prossimi">
              <CardTitle to={WORK_PATH.agenda}>Prossimi termini</CardTitle>
              {view.deadlines.length === 0 ? (
                <p className={cn('py-3 text-sm', META)}>Nessun termine nei prossimi 7 giorni.</p>
              ) : (
                <ul aria-label="Prossimi termini">
                  {view.deadlines.slice(0, 6).map((event) => <QuadroRow key={event.code} event={event} today={today} />)}
                </ul>
              )}
            </Card>
            <Card className="p-5" data-quadro="carico">
              <CardTitle to={WORK_PATH.agenda}>Carico per persona</CardTitle>
              {open.failed && <WorkReadError onRetry={open.reload} />}
              {open.loading && !open.failed && <WorkLoading />}
              {open.data && load.length === 0 && <p className={cn('py-3 text-sm', META)}>Nessun evento aperto.</p>}
              {load.length > 0 && (
                <ul aria-label="Eventi aperti per persona" className="mt-1">
                  {load.map(([person, n]) => (
                    <li key={person} className="grid min-h-11 grid-cols-[minmax(0,8rem)_minmax(0,1fr)_2rem] items-center gap-3">
                      {person ? (
                        <Link to={WORK_PATH.person(person)} className="truncate text-sm text-ink-900 hover:underline dark:text-ink-50">{person}</Link>
                      ) : (
                        <span className={cn('truncate text-sm', META)}>Senza responsabile</span>
                      )}
                      <span aria-hidden className="h-2 rounded-full bg-secondary">
                        <span className="block h-2 rounded-full bg-ink-500 dark:bg-ink-400" style={{ width: `${Math.round((n / top) * 100)}%` }} />
                      </span>
                      <span className="text-right text-sm font-medium tabular-nums text-ink-900 dark:text-ink-50">{n}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
