import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Flag } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { workService } from '../../../services/workService';
import { useAppStore } from '../../../store/useAppStore';
import type { Task } from '../../../types/tasks';
import { addDaysToIsoDate, formatDateForDisplay } from '../../../utils/dateUtils';
import { memberName, type WorkEvent } from '../../../types/work';
import { countdown } from '../planner/taskDates';
import { PRIORITY_FLAG, PRIORITY_TEXT } from '../planner/plannerStyles';
import type { Optimistic } from '../planner/taskActions';
import { TaskSheetScope, useTaskSheet } from '../planner/TaskSheetScope';
import { useTaskView } from '../planner/useTaskView';
import { WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { useWorkLoad } from './WorkAgendaRead';
import { WorkHeading } from './WorkHeading';
import { usePracticeNames } from './usePracticeNames';
import { EVENT_TYPE_LABEL, WORK_PATH } from './workLabels';
import { COUNT_PILL, DEADLINE_TONE, META } from './workStyles';
import { openWorkEvent } from './workStore';
import { answering, linkedTaskIdsOf } from './useWorkAgenda';
import { mergeQuadro, sortQuadroTasks, type QuadroItem } from './quadroTasks';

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

/** The task's practice by its name (its dossier's title), or none. */
function useTaskPractice(task: Task): string {
  return useAppStore((s) => (task.dossierId ? s.dossiers.find((d) => d.id === task.dossierId)?.title ?? '' : ''));
}

/** «Urgente» (or «Alta»…) in the planner's own colour and flag: the priority said in words, a colour never alone. */
function TaskPriority({ task, onDark = false }: { task: Task; onDark?: boolean }) {
  if (task.priority >= 4) return null;
  return (
    <span className={cn('inline-flex items-center gap-1 font-medium', onDark ? 'text-red-300' : PRIORITY_TEXT[task.priority])}>
      <Flag size={12} aria-hidden className={cn('shrink-0', !onDark && PRIORITY_FLAG[task.priority])} />
      {task.priority === 1 ? 'Urgente' : task.priority === 2 ? 'Alta' : 'Media'}
    </span>
  );
}

/** A task on a list of the Quadro: opens the task's sheet, as the Agenda's row does. */
function QuadroTaskRow({ task, day, today }: { task: Task; day: string; today: string }) {
  const sheet = useTaskSheet();
  const practice = useTaskPractice(task);
  const count = countdown(day, today);
  return (
    <li data-quadro-task className="flex flex-wrap items-center gap-x-3 border-t border-slate-200 first:border-t-0 dark:border-slate-800">
      <Button
        variant="quiet"
        size="lg"
        onClick={() => sheet.open(task)}
        className="h-auto min-h-11 min-w-0 flex-1 basis-48 flex-col items-start justify-center gap-0 rounded-lg px-2 py-1.5 text-left"
      >
        <span className="text-sm font-medium text-ink-900 dark:text-ink-50">{task.title}</span>
        <span className={cn('flex flex-wrap items-baseline gap-x-2 text-xs font-normal', META)}>
          Compito{practice ? ` · ${practice}` : ''}
          <TaskPriority task={task} />
        </span>
      </Button>
      <span className="flex items-center gap-2">
        <span className={META}>{formatDateForDisplay(day)}</span>
        <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>
      </span>
    </li>
  );
}

/** A task of today's list, in the dark card. */
function TodayTaskRow({ task }: { task: Task }) {
  const sheet = useTaskSheet();
  const practice = useTaskPractice(task);
  return (
    <li data-quadro-task className="border-t border-ink-700 first:border-t-0">
      <Button
        variant="quiet"
        size="lg"
        onClick={() => sheet.open(task)}
        className="h-auto min-h-11 w-full justify-start gap-3 px-1 py-2 text-left text-ink-50 hover:bg-ink-800 hover:text-ink-50 dark:hover:bg-ink-700"
      >
        {task.plannedTime && <span className="w-12 shrink-0 text-xs font-normal tabular-nums text-ink-300">{task.plannedTime}</span>}
        <span className="min-w-0 font-normal">
          <span className="block text-sm font-medium">{task.title}</span>
          <span className="flex flex-wrap items-baseline gap-x-2 text-xs text-ink-300">
            Compito{practice ? ` · ${practice}` : ''}
            <TaskPriority task={task} onDark />
          </span>
        </span>
      </Button>
    </li>
  );
}

/** A line of a merged list of the Quadro, event or task. */
function QuadroLine({ item, today, name }: { item: QuadroItem; today: string; name: (code: string) => string }) {
  return item.kind === 'event'
    ? <QuadroRow event={item.event} today={today} practice={name(item.event.practice)} />
    : <QuadroTaskRow task={item.task} day={item.day} today={today} />;
}

/**
 * The Quadro (v4.1), from what `/api/work` answers today, and the plain tasks the planner's own lists answer (an impegno that is
 * a task — «Compito» in «Nuovo impegno» — is not an event: the week's view never carries it, so without them a task for today,
 * urgent as it may be, was in no box). Each box is as tall as what it holds and says a thing once:
 * «Oggi» (with the count of what is late and of the alarms, which link to their views), «In ritardo» and the next
 * seven days as lists, and the load per person beside them. A box with nothing to say is not drawn, and the two columns
 * are independent stacks, so a short one never leaves an empty cell. No hours, no amounts, no contacts, no documents:
 * those need backend that does not exist (B3, B1, B2), so they are not drawn. A practice is its name, not its code.
 */
export function WorkQuadroView() {
  const week = useWorkLoad(() => workService.weekView(), 'quadro-week');
  const open = useWorkLoad(() => workService.listEvents().then((all) => all.filter((event) => event.open)), 'quadro-open');
  const { name } = usePracticeNames();
  // The plain tasks, as the Agenda lists them (Work's own, the tasks an event made and the task that IS an event left out).
  const todayTasks = useTaskView('today', undefined, 'work');
  const nextTasks = useTaskView('upcoming', undefined, 'work');
  const tasksRead = [todayTasks, nextTasks];
  // Which tasks are an event's own is known from the open events: until they are read, no task is drawn (or drawn twice).
  const tasksSettled = tasksRead.every((read) => read.answer !== null || read.status === 'error') && (open.data !== null || open.failed);
  const tasksFailed = tasksRead.some((read) => read.status === 'error' && read.answer === null);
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
    const lateEvents = dated.filter((event) => (event.effectiveDate as string) < data.today).sort(byDate);
    const comingEvents = dated.filter((event) => (event.effectiveDate as string) > data.today && (event.effectiveDate as string) <= last).sort(byDate);
    // The tasks that are an event's own are the event's, not listed twice (a deadline and its task are one thing).
    const linked = linkedTaskIdsOf(open.data, data.events);
    const mine = (tasks: readonly Task[] | undefined) => (tasks ?? []).filter((task) => !linked.has(task.id) && !(task.parentId !== null && linked.has(task.parentId)));
    const tasks = sortQuadroTasks(tasksSettled ? mine(todayTasks.answer?.tasks) : [], tasksSettled ? mine(nextTasks.answer?.tasks) : [], data.today);
    const late = mergeQuadro(lateEvents, tasks.late);
    const coming = mergeQuadro(comingEvents, tasks.coming);
    return { onToday, timed, allDay, onTodayTasks: tasks.onToday, late, coming, comingEvents, alarms: events.filter((event) => event.alarm).length, sheetTasks: [...tasks.onToday, ...tasks.late.map((l) => l.task), ...tasks.coming.map((c) => c.task)] };
  }, [week.data, open.data, tasksSettled, todayTasks.answer, nextTasks.answer]);
  // A task in the sheet comes from «today» or from the next days: a tick or a trash there hides it in both (the review of #150).
  const bothViews: Optimistic = useMemo(() => ({
    hide: (id) => { todayTasks.optimistic.hide(id); nextTasks.optimistic.hide(id); },
    show: (id) => { todayTasks.optimistic.show(id); nextTasks.optimistic.show(id); },
    landed: (id) => { todayTasks.optimistic.landed(id); nextTasks.optimistic.landed(id); },
  }), [todayTasks.optimistic, nextTasks.optimistic]);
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
      {!week.failed && (week.loading || (view && !tasksSettled && !tasksFailed)) && <WorkLoading />}
      {!week.failed && tasksFailed && <WorkReadError onRetry={() => { if (todayTasks.status === 'error') todayTasks.reload(); if (nextTasks.status === 'error') nextTasks.reload(); }} />}
      {/* The tasks' sheet opens over the Quadro, as an event's does. */}
      {view && (tasksSettled || tasksFailed) && (
        <TaskSheetScope tasks={view.sheetTasks} today={today} optimistic={bothViews}>
          {/* Two columns of about the same height (Luca 4-12: no right column with one box alone): «Oggi» and the load on the
              left, the late and the coming on the right. Under `lg` the wrappers vanish and `order` keeps the reading order. */}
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
                    {view.onTodayTasks.length > 0 && <> · {plural(view.onTodayTasks.length, 'compito', 'compiti')}</>}
                    {view.late.length > 0 && <> · <span className="font-medium text-red-300">{view.late.length} in ritardo</span></>}
                    {view.alarms > 0 && (
                      <> · <Link to={WORK_PATH.alarms} className="rounded-md underline-offset-2 hover:underline">{plural(view.alarms, 'avviso', 'avvisi')}</Link></>
                    )}
                  </p>
                </div>
                {view.onToday.length === 0 && view.onTodayTasks.length === 0 ? (
                  <p className="py-2 text-sm text-ink-200">Niente in scadenza né in udienza oggi.</p>
                ) : (
                  <ul aria-label="Oggi" className="mt-1">
                    {view.timed.map((event) => <TodayRow key={event.code} event={event} practice={name(event.practice)} />)}
                    {view.allDay.length > 0 && (
                      <li role="presentation" className={cn('px-1 pb-1 text-xs font-semibold text-ink-300', view.timed.length > 0 ? 'border-t border-ink-700 pt-3' : 'pt-1')}>Giornata</li>
                    )}
                    {view.allDay.map((event) => <TodayRow key={event.code} event={event} practice={name(event.practice)} />)}
                    {view.onTodayTasks.length > 0 && (view.onToday.length > 0
                      ? <li role="presentation" className="border-t border-ink-700 px-1 pb-1 pt-3 text-xs font-semibold text-ink-300">Compiti</li>
                      : null)}
                    {view.onTodayTasks.map((task) => <TodayTaskRow key={task.id} task={task} />)}
                  </ul>
                )}
              </Card>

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
            </div>

            <div className="contents min-w-0 lg:grid lg:gap-4">
              {view.late.length === 0 ? (
                <p data-quadro="ritardo" className={cn('order-2 px-1 text-sm', META)}>Niente in ritardo.</p>
              ) : (
                <Panel
                  data-quadro="ritardo"
                  className="order-2"
                  title="In ritardo"
                  to={WORK_PATH.alarms}
                  aside={view.late.length > LATE_ROWS ? `Le prime ${LATE_ROWS} di ${view.late.length}` : undefined}
                >
                  <ul aria-label="In ritardo">
                    {view.late.slice(0, LATE_ROWS).map((item) => <QuadroLine key={item.kind === 'event' ? item.event.code : item.task.id} item={item} today={today} name={name} />)}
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
                    [view.comingEvents.filter((event) => event.type === 'deadline').length, 'termine', 'termini'],
                    [view.comingEvents.filter((event) => event.type === 'hearing').length, 'udienza', 'udienze'],
                    [view.coming.filter((item) => item.kind === 'task').length, 'compito', 'compiti'],
                  ].filter(([n]) => n as number > 0).map(([n, one, many]) => plural(n as number, one as string, many as string)).join(' · ')}
                >
                  <ul aria-label="Prossimi 7 giorni">
                    {view.coming.slice(0, WEEK_ROWS).map((item) => <QuadroLine key={item.kind === 'event' ? item.event.code : item.task.id} item={item} today={today} name={name} />)}
                  </ul>
                </Panel>
              ) : (
                <p data-quadro="prossimi" className={cn('order-3 px-1 text-sm', META)}>Nessun termine, udienza o compito nei prossimi 7 giorni.</p>
              )}
            </div>
          </div>
        </TaskSheetScope>
      )}
    </div>
  );
}
