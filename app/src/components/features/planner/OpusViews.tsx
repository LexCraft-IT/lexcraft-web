import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, FolderOpen, RotateCcw } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { dur, ease } from '../../../lib/motion';
import { prefersReducedMotion } from '../../../features/sections/sectionTransition';
import { useAppStore } from '../../../store/useAppStore';
import { addDaysToIsoDate, todayInRome } from '../../../utils/dateUtils';
import type { Task, TaskView } from '../../../types/tasks';
import { FOCUS_RING } from '../studia/progress/tokens';
import { Button } from '../../ui/Button';
import { CARD_RADIUS } from '../../ui/controlStyles';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import { dossierRecency } from '../dossier/dossierUtils';
import { countsParts } from '../dossier/dossierLayout';
import { usePracticeIndex } from '../work/practiceIndex';
import { PracticeNextEvent } from '../work/PracticeListLines';
import { WorkCode } from '../work/WorkCode';
import { AgendaFilters } from '../work/AgendaFilters';
import { WorkEventList, WorkReadError } from '../work/WorkAgendaLoad';
import { workStore } from '../work/workStore';
import { useAgendaFilter, useWorkAgenda, withoutLinked } from '../work/useWorkAgenda';
import { agendaSentence, dayTitle } from '../work/agendaWords';
import { QuickAddField } from './QuickAddField';
import { useUndatedImpegni } from '../work/impegni/useUndatedImpegni';
import type { Optimistic } from './taskActions';
import { rescheduleWithUndo, restoreTask } from './taskActions';
import { WeekPlanner } from './WeekPlanner';
import { blockHeading, dayHeading, groupUpcoming, splitToday, UPCOMING_DAYS } from './taskDates';
import type { TaskDraft } from './taskDraft';
import { TaskList } from './TaskList';
import { scrollParentOf } from '../practice/practiceView';
import { TaskSheetScope } from './TaskSheetScope';
import { TaskGroup } from './TaskGroup';
import { WeekStrip } from './WeekStrip';
import { TaskListSkeleton, TaskViewEmpty, TaskViewError, TruncatedNote } from './TaskViewStates';
import { Arrive } from '../../ui/Arrive';
import { useTaskView } from './useTaskView';
import { inSection, useTaskSection } from './taskSection';
import { plannerStore } from './plannerStore';

interface FrameProps {
  view: TaskView;
  heading: string;
  /** The trash's line under its title: what happens to what is there. The planner's views say nothing of themselves (LC83). */
  line?: string;
  defaults?: (today: string) => Partial<TaskDraft>;
  /** Above the rows, under the quick add: the week's strip on «Prossimi giorni». */
  before?: (today: string, tasks: Task[]) => ReactNode;
  children: (tasks: Task[], today: string, optimistic: ReturnType<typeof useTaskView>['optimistic']) => ReactNode;
  /** What an empty view shows; without it the view draws its groups all the same. */
  empty?: ReactNode;
  /** Work's Agenda: the tasks the view lists (the ones the core made from an event are the event's, not listed twice). */
  select?: (tasks: Task[]) => Task[];
  /** Work's Agenda: the view has events to draw, so «empty» (about tasks) does not apply. */
  more?: boolean;
  /**
   * Work's Agenda: the state of the reads of Work behind the view (events, undated impegni). A read that failed shows its
   * error with «Riprova» and never the «empty» sentence — an agenda that could not be read is not an empty one — and the
   * first read on its way says nothing of emptiness either.
   */
  workRead?: { failed: boolean; loading: boolean; retry: () => void };
}

/**
 * The quick add's own entrance (Luca 4 Dec 2026: «Aggiungi un compito» stayed still between «Scadenziario» and «Lista
 * d'ingresso», where the box is the same in the same place and the view's fade is all there is to see; it moved only
 * coming back from the trash, where it was new). Every view brings it in with a slide of its own, 10 px up in `dur.panel`, on
 * top of the view's fade — a movement of a part of the page, not a second page change. Not under reduced motion; without
 * Web Animations it is simply there.
 */
function QuickAddEntrance({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || typeof el.animate !== 'function' || prefersReducedMotion()) return undefined;
    const coming = el.animate([{ transform: 'translateY(10px)' }, { transform: 'none' }], { duration: dur.panel * 1000, easing: `cubic-bezier(${ease.out.join(', ')})` });
    return () => coming.cancel();
  }, []);
  return <div ref={box}>{children}</div>;
}

/**
 * One view of Opus: the quick add (not in the trash), then the tasks as the view groups them, in one
 * `TaskSheetScope` (the rows' order and the task's sheet). The first read holds the rows' places; a failed read says
 * so with «Riprova» and keeps what was on screen; «today» is the server's day. One way to add, the field, in the flow
 * at every width (LC83, L-73): no button floats over the list, no sheet rises over it.
 */
function ViewFrame({ view, heading, line, defaults, before, children, empty, select, more = false, workRead }: FrameProps) {
  // Work's or Learn's own tasks (LC130), as the page around the view says.
  const section = useTaskSection();
  const state = useTaskView(view, undefined, section);
  // Where Work is, the one way in is «Nuovo impegno» at the top of the Agenda (`OpusPage`): no field here.
  const workEntry = workStore((s) => s.gate.state === 'present') && section === 'work';
  const today = state.answer?.today ?? todayInRome();
  const read = state.answer?.tasks ?? [];
  const tasks = select ? select(read) : read;
  // The inbox has no group to carry its count: its tab does (LC83). The tasks, not their subtasks.
  const count = state.answer ? tasks.filter((task) => !task.parentId).length : null;
  useEffect(() => {
    if (view !== 'inbox') return undefined;
    plannerStore.getState().setInboxCount(count);
    return () => plannerStore.getState().setInboxCount(null);
  }, [view, count]);
  // Nothing to draw yet and a read of Work not settled (on its way, or failed): no sentence of emptiness, no empty groups.
  const unsettled = tasks.length === 0 && !more && workRead !== undefined && (workRead.failed || workRead.loading);
  return (
    <section aria-labelledby={`opus-${view}`} className="min-w-0 space-y-5 pb-8">
      {/* Where the focus goes when the last row leaves (`focusAwayFrom`). Said to a screen reader only: the tab names
          the view. */}
      <h2 id={`opus-${view}`} tabIndex={-1} data-focus-fallback className="sr-only">{heading}</h2>
      {line && <p className="text-sm text-slate-600 dark:text-slate-400">{line}</p>}
      {/* Keyed on the day: a page left open overnight proposes the new day, not the one it was opened on. */}
      {defaults && !workEntry && <QuickAddEntrance><QuickAddField key={today} view={view} today={today} defaults={defaults(today)} /></QuickAddEntrance>}
      {before?.(today, tasks)}
      <div aria-busy={state.status === 'loading'} className={cn('space-y-6', state.status === 'loading' && state.answer && 'opacity-60 transition-opacity')}>
        {state.status === 'error' && <TaskViewError onRetry={state.reload} />}
        {workRead?.failed && <WorkReadError onRetry={workRead.retry} />}
        {/* The rows come in once the first read answers (LC98); a read again keeps them, dimmed. */}
        <Arrive loading={state.answer === null && state.status === 'loading'} placeholder={<TaskListSkeleton />}>
          {state.answer !== null && (
            // Mounted on an empty view too: a sheet open on the last task stays open when the task leaves the view.
            <TaskSheetScope tasks={tasks} today={today} optimistic={state.optimistic} className="space-y-8">
              {unsettled ? (workRead?.failed ? null : <TaskListSkeleton />) : tasks.length === 0 && !more && empty ? empty : children(tasks, today, state.optimistic)}
            </TaskSheetScope>
          )}
        </Arrive>
        {state.answer?.truncated && <TruncatedNote />}
      </div>
    </section>
  );
}

/** «Oggi» by dossier: one group per dossier, by title, the inbox last; the order inside each is the server's. */
function byDossier(tasks: Task[], titleOf: (id: string) => string): { dossierId: string | null; title: string; tasks: Task[] }[] {
  const groups = new Map<string | null, Task[]>();
  for (const task of tasks) {
    const list = groups.get(task.dossierId) ?? [];
    list.push(task);
    groups.set(task.dossierId, list);
  }
  return [...groups.entries()]
    .map(([dossierId, list]) => ({ dossierId, title: dossierId ? titleOf(dossierId) : "Lista d'ingresso", tasks: list }))
    .sort((a, b) => (a.dossierId === null ? 1 : b.dossierId === null ? -1 : a.title.localeCompare(b.title, 'it')));
}

const NEXT_ROW = cn(
  'flex min-h-[44px] w-full items-center gap-3 border-t border-slate-200 px-1 text-left text-sm transition-colors hover:bg-slate-100/60 dark:border-slate-800 dark:hover:bg-slate-900/60',
  FOCUS_RING,
);

/**
 * An empty «Scadenziario» (LC83): one line — the field is right above it — then «Riprendi», the dossiers last worked
 * on (the Corpus desk's, by `dossierRecency`: created or last added to, not opened), one row each. W6: a row says what
 * the dossier holds of use — a Work practice its code and next event, another its sources —, never «Pratica di lavoro
 * · 0 voci» for a practice full of events (every dossier here is of the section's kind: its name said nothing).
 */
function TodayEmpty() {
  const dossiers = useAppStore((s) => s.dossiers);
  // In Learn the pratiche di studio, in Work the others (LC130): the ones whose new tasks this list shows.
  const section = useTaskSection();
  const gate = workStore((s) => s.gate);
  // Work's practices only where they are (a study dossier is never one): Learn reads nothing of Work.
  const { byDossier: practices, eventsRead } = usePracticeIndex(gate.state === 'present' && section !== 'learn' && section !== 'forum');
  const today = gate.state === 'present' ? gate.status.today : '';
  const recent = [...dossiers]
    .filter((d) => !section || inSection({ origin: d.kind ?? 'lavoro' }, section))
    .sort((a, b) => dossierRecency(b) - dossierRecency(a))
    .slice(0, 3);
  return (
    <div className="space-y-6">
      <p className="text-slate-700 dark:text-slate-300">Nessun compito per oggi</p>
      {recent.length > 0 && (
        <section aria-labelledby="opus-today-riprendi">
          <h3 id="opus-today-riprendi" className="mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">Riprendi</h3>
          <ul className="border-b border-slate-200 dark:border-slate-800">
            {recent.map((d) => {
              const practice = practices.get(d.id);
              return (
                <li key={d.id}>
                  <Link to={`/pratiche?dossier=${encodeURIComponent(d.id)}`} className={cn(NEXT_ROW, 'flex-wrap gap-y-0 py-1.5')}>
                    <span className="flex min-w-0 flex-1 basis-56 items-baseline gap-2">
                      {practice && <span className="shrink-0"><WorkCode code={practice.practice.code} /></span>}
                      <span title={d.title} className="truncate text-slate-900 dark:text-slate-50">{d.title}</span>
                    </span>
                    {practice ? (
                      <PracticeNextEvent entry={practice} today={today} eventsRead={eventsRead} className="min-w-0 flex-1 basis-48 flex-nowrap" />
                    ) : (
                      <span className="shrink-0 text-slate-600 dark:text-slate-400">{countsParts(d.items).join(' · ')}</span>
                    )}
                    <ChevronRight size={16} aria-hidden className="shrink-0 text-slate-500" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/** «Raggruppa» of «Scadenziario», in the page over its rows (L-73, LC91): a choice of two, at the fields' height (LC110). */
function GroupingToggle() {
  const grouping = plannerStore((s) => s.grouping);
  return (
    <SegmentedTabs
      size="sm"
      label="Raggruppa"
      className="w-fit"
      tabs={[{ id: 'date', label: 'Per data' }, { id: 'dossier', label: 'Per pratica' }]}
      value={grouping}
      onChange={(choice) => plannerStore.getState().setGrouping(choice)}
    />
  );
}

/**
 * «Scadenziario»: by date — the missed deadlines first, then the tasks late on their planned day, then today's, whose
 * rows do not say «Oggi» again — or by dossier, as «Raggruppa» over the rows says (`GroupingToggle`). A new task is
 * for today.
 */
export function TodayView() {
  const grouping = plannerStore((s) => s.grouping);
  const dossiers = useAppStore((s) => s.dossiers);
  const navigate = useNavigate();
  const titleOf = (id: string) => dossiers.find((d) => d.id === id)?.title ?? 'Pratica';
  // Work's Agenda: today's hearings and terms above the tasks; the tasks made from an event are that event's.
  const agenda = useWorkAgenda({ person: '', area: '' });
  // A day's group: a title of the page in Work's Agenda («Oggi» with the day in full), the planner's short form elsewhere.
  const workDay = (day: string, today: string) => (agenda.enabled ? { heading: dayTitle(day, today).title, second: dayTitle(day, today).second, title: true } : { heading: blockHeading(day, today) });
  const onToday = agenda.enabled ? agenda.events.filter((event) => event.open && event.effectiveDate === agenda.today) : [];
  const eventsToday = onToday.length > 0 && agenda.today !== null && (
    <TaskGroup key="events" foldKey="today:events" heading="Udienze e termini di oggi" title count={onToday.length}>
      <WorkEventList label="Udienze e termini di oggi" events={onToday} today={agenda.today} />
    </TaskGroup>
  );
  // A task entered with no date stays so: it is listed at the foot of Oggi, as «Senza data».
  const undated = useUndatedImpegni(agenda.enabled);
  const undatedGroup = (day: string, optimistic: Optimistic) => undated.tasks.length > 0 && (
    <TaskGroup key="undated" foldKey="today:undated" heading="Senza data" title={agenda.enabled} count={undated.tasks.length}>
      <TaskList label="Senza data" tasks={undated.tasks} today={day} optimistic={undated.wrap(optimistic)} subtasksOpen withSubtasks />
    </TaskGroup>
  );
  return (
    <ViewFrame
      view="today"
      heading={agenda.enabled ? 'Oggi' : 'Scadenziario'}
      // Work's Agenda says the day and what expires before its rows (rifinitura 2), once the week is read.
      line={agenda.enabled && agenda.today && !agenda.loading && !agenda.failed ? agendaSentence(agenda.events, agenda.today) : undefined}
      defaults={(day) => ({ plannedDate: day })}
      select={agenda.enabled ? (tasks) => withoutLinked(tasks, agenda.linkedTaskIds) : undefined}
      more={onToday.length > 0 || undated.tasks.length > 0}
      workRead={{ failed: agenda.failed || undated.failed, loading: agenda.loading || undated.loading, retry: () => { agenda.reload(); undated.retry(); } }}
      before={(_day, tasks) => tasks.length > 0 && <GroupingToggle />}
      empty={<TodayEmpty />}
    >
      {(tasks, day, optimistic) => {
        if (grouping === 'dossier') {
          return [eventsToday, ...byDossier(tasks, titleOf).map((group) => (
            <TaskGroup
              key={group.dossierId ?? 'inbox'}
              foldKey={`today:dossier:${group.dossierId ?? 'inbox'}`}
              heading={group.title}
              count={group.tasks.length}
              actions={group.dossierId ? [{ label: 'Apri la pratica', icon: FolderOpen, onSelect: () => navigate(`/pratiche?dossier=${encodeURIComponent(group.dossierId!)}`) }] : []}
            >
              <TaskList label={group.title} tasks={group.tasks} today={day} optimistic={optimistic} showDossier={false} subtasksOpen withSubtasks />
            </TaskGroup>
          )), undatedGroup(day, optimistic)];
        }
        const { missedDeadline, late, today: rest } = splitToday(tasks, day);
        return (
          <>
            {eventsToday}
            {missedDeadline.length > 0 && (
              <TaskGroup foldKey="today:missed" heading="Termini scaduti" title={agenda.enabled} count={missedDeadline.length}>
                <TaskList label="Termini scaduti" tasks={missedDeadline} today={day} optimistic={optimistic} subtasksOpen withSubtasks />
              </TaskGroup>
            )}
            {late.length > 0 && (
              <TaskGroup foldKey="today:late" heading="In ritardo" title={agenda.enabled} count={late.length}>
                <TaskList label="In ritardo" tasks={late} today={day} optimistic={optimistic} subtasksOpen withSubtasks />
              </TaskGroup>
            )}
            {rest.length > 0 && (
              <TaskGroup foldKey="today:today" {...workDay(day, day)} count={rest.length}>
                <TaskList label={dayHeading(day, day)} tasks={rest} today={day} optimistic={optimistic} subtasksOpen withSubtasks dayShown={day} />
              </TaskGroup>
            )}
            {undatedGroup(day, optimistic)}
          </>
        );
      }}
    </ViewFrame>
  );
}

/**
 * «Prossimi giorni» (P2c): the strip of the seven days the server answers (`view=upcoming`: today and the six after
 * it), then one block per day — its heading («Oggi · mar 17», «Domani · mer 18», «Gio 19»), its tasks — even an empty
 * one, so a day chosen in the strip has a place to scroll to; with no task in the seven days, one line instead. A task sits under its planned date when that is in the
 * seven days, else under its deadline (`groupUpcoming`).
 */
export function UpcomingView() {
  const [chosen, setChosen] = useState<string | null>(null);
  // «Elenco» is the view as it was; «Planner» is the week's drag surface over the same tasks.
  const [mode, setMode] = useState<'elenco' | 'planner'>('elenco');
  // Work's Agenda («Settimana»): the week's events join the tasks, per day, filtered by person or area; online it is the tasks.
  const filter = useAgendaFilter();
  const agenda = useWorkAgenda(filter);
  // A day's group: a title of the page in Work's Agenda («Oggi» with the day in full), the planner's short form elsewhere.
  const workDay = (day: string, today: string) => (agenda.enabled ? { heading: dayTitle(day, today).title, second: dayTitle(day, today).second, title: true } : { heading: blockHeading(day, today) });
  const select = (day: string) => {
    setChosen(day);
    // The content scroller alone moves, so the block's heading stops just under the strip where it sticks (its `top`,
    // the phone's bar, and its height). Not `scrollIntoView`: it also scrolls the layout's `overflow: hidden` ancestors
    // when the scroller is at its end, and the whole page, strip and all, slides up with no way back.
    requestAnimationFrame(() => {
      const block = document.getElementById(`opus-day-${day}`);
      const scroller = block && scrollParentOf(block);
      if (!block || !scroller) return;
      const strip = document.querySelector<HTMLElement>('[data-week-strip]');
      const clear = (strip ? (parseFloat(getComputedStyle(strip).top) || 0) + strip.offsetHeight : 0) + 12;
      const top = block.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - clear;
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
      scroller.scrollTo?.({ top: Math.max(0, top), behavior: still ? 'auto' : 'smooth' });
    });
  };
  const daysFrom = (today: string) => Array.from({ length: UPCOMING_DAYS }, (_, i) => addDaysToIsoDate(today, i));
  // A day chosen before midnight, now past, gives way to today.
  const selectedFor = (today: string) => (chosen && daysFrom(today).includes(chosen) ? chosen : today);
  const events = agenda.enabled ? agenda.events : [];
  // What the Avvisi band shows on top is not said again under it.
  const inBand = workStore((s) => s.avvisiShown);
  const eventsOn = (day: string) => events.filter((event) => event.effectiveDate === day);
  return (
    <ViewFrame
      view="upcoming"
      heading={agenda.enabled ? 'Settimana' : 'Prossimi giorni'}
      defaults={(day) => ({ plannedDate: day })}
      // With a filter «Elenco» lists only the events: a task has neither person nor area. «Planner» is the tasks alone, so it keeps them.
      select={agenda.enabled ? (tasks) => (agenda.filtering && mode === 'elenco' ? [] : withoutLinked(tasks, agenda.linkedTaskIds)) : undefined}
      more={events.length > 0}
      workRead={agenda.enabled ? { failed: agenda.failed, loading: agenda.loading, retry: agenda.reload } : undefined}
      // Nothing in the seven days: one line, not seven groups at 0 (LC91).
      empty={<p className="text-slate-700 dark:text-slate-300">{agenda.enabled ? 'Niente in agenda nei prossimi giorni' : 'Nessun compito nei prossimi giorni'}</p>}
      before={(today, tasks) => (
        <>
          {agenda.enabled && <AgendaFilters filter={filter} onChange={filter.set} tasksStay={mode === 'planner'} />}
          <SegmentedTabs
            size="sm"
            label="Vista della settimana"
            className="mb-3 w-fit"
            tabs={[{ id: 'elenco', label: 'Elenco' }, { id: 'planner', label: 'Planner' }]}
            value={mode}
            onChange={setMode}
          />
          <WeekStrip
            today={today}
            days={daysFrom(today)}
            selected={selectedFor(today)}
            counts={new Map(daysFrom(today).map((day) => [day, (groupUpcoming(tasks, today).find((group) => group.day === day)?.tasks.length ?? 0) + eventsOn(day).length]))}
            unit={agenda.enabled ? ['impegno', 'impegni'] : undefined}
            onSelect={select}
          />
        </>
      )}
    >
      {(tasks, today, optimistic) => {
        const byDay = new Map(groupUpcoming(tasks, today).map((group) => [group.day, group.tasks]));
        const days = daysFrom(today);
        const urgent = events.filter((event) => (event.effectiveDate === null || event.effectiveDate < today) && !inBand.includes(event.code));
        const later = events.filter((event) => event.effectiveDate !== null && event.effectiveDate > days[days.length - 1]);
        return (
          <>
            {urgent.length > 0 && (
              <TaskGroup foldKey="upcoming:urgent" heading="Da guardare subito" title={agenda.enabled} count={urgent.length}>
                <WorkEventList label="Date passate o mancanti" events={urgent} today={today} />
              </TaskGroup>
            )}
            {mode === 'planner' ? (
              <WeekPlanner tasks={tasks} today={today} days={days} onReschedule={(task, targetDay) => void rescheduleWithUndo(task, tasks, targetDay, today)} />
            ) : days.map((day) => {
              const listed = byDay.get(day) ?? [];
              const dayEvents = eventsOn(day);
              return (
                <TaskGroup key={day} anchorId={`opus-day-${day}`} foldKey={`upcoming:${day}`} {...workDay(day, today)} count={listed.length + dayEvents.length}>
                  {dayEvents.length > 0 && <WorkEventList label={`Eventi: ${dayHeading(day, today)}`} events={dayEvents} today={today} />}
                  {listed.length > 0 && <TaskList label={dayHeading(day, today)} tasks={listed} today={today} optimistic={optimistic} subtasksOpen withSubtasks dayShown={day} />}
                </TaskGroup>
              );
            })}
            {later.length > 0 && (
              <TaskGroup foldKey="upcoming:later" heading="Più avanti" title={agenda.enabled} count={later.length}>
                <WorkEventList label="Più avanti" events={later} today={today} />
              </TaskGroup>
            )}
            {agenda.enabled && agenda.window && (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Si mostrano le udienze dei prossimi {agenda.window.hearingDays} giorni e le altre scadenze dei prossimi {agenda.window.otherDays}, con ciò che è scaduto o senza data. Il mese è nella scheda «Mese».
              </p>
            )}
          </>
        );
      }}
    </ViewFrame>
  );
}

/** «Lista d'ingresso»: the tasks of no dossier, their subtasks behind each row's counter; its count on its tab. */
export function InboxView() {
  return (
    <ViewFrame
      view="inbox"
      heading="Lista d'ingresso"
      defaults={() => ({})}
      empty={<p className="text-slate-700 dark:text-slate-300">La lista d'ingresso è vuota</p>}
    >
      {(tasks, day, optimistic) => <TaskList label="Lista d'ingresso" tasks={tasks} today={day} optimistic={optimistic} />}
    </ViewFrame>
  );
}

const deletedOn = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' });

/** The tasks in the trash, latest first, each restored with its subtasks; after 30 days they are gone. */
export function TaskTrashView() {
  return (
    <ViewFrame
      view="trash"
      heading="Cestino dei compiti"
      line="I compiti eliminati restano qui per 30 giorni, poi sono cancellati."
      empty={<TaskViewEmpty title="Il cestino dei compiti è vuoto" />}
    >
      {(tasks, _day, optimistic) => (
        <ul aria-label="Compiti nel cestino" className="grid grid-cols-1 gap-1">
          {tasks.map((task) => (
            <li key={task.id} className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/40', CARD_RADIUS)}>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] text-slate-900 [overflow-wrap:anywhere] dark:text-slate-50">{task.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {task.parentId ? 'Sottocompito · ' : ''}Eliminato{task.deletedAt ? ` il ${deletedOn.format(new Date(task.deletedAt))}` : ''}
                </p>
              </div>
              <Button type="button" variant="secondary" icon={<RotateCcw size={16} aria-hidden />} onClick={() => void restoreTask(task, optimistic)}>
                Ripristina<span className="sr-only">: {task.title}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </ViewFrame>
  );
}
