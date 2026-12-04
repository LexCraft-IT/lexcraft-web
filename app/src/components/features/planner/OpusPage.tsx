import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useOutlet } from 'react-router-dom';
import { scrollParentOf } from '../practice/practiceView';
import { CalendarDays, CalendarCheck, CalendarRange, Inbox, Trash2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { pageName } from '../../../features/sections/pageNames';
import { PageFrame } from '../../layout/PageFrame';
import { ViewSlide } from '../../layout/ViewSlide';
import { SegmentedTabLinks } from '../../ui/SegmentedTabs';
import { buttonClassName } from '../../ui/buttonStyles';
import { plannerStore } from './plannerStore';
import { setFootBarRoom } from '../../ui/notifications/footBar';
import { AvvisiBand } from '../work/AvvisiBand';
import { useWorkStatus } from '../work/useWorkStatus';
import { WorkEventSheet } from '../work/WorkEventSheet';
import { QuickAddField } from './QuickAddField';
import { workStore } from '../work/workStore';
import { todayInRome } from '../../../utils/dateUtils';
import type { TaskView } from '../../../types/tasks';
import { TASK_BASE, TaskSectionContext, type TaskSection } from './taskSection';

/** The planner's views, tabs of the page since Work's bar lists only its five entries (D-315, LC8): the short
 *  word on a phone, where they are the bar at the foot, the full name from `md`, one name each (LC83). Where Work is
 *  (the desktop app) «Prossimi giorni» is «Settimana», which holds the week's events with the tasks, and «Mese»
 *  is added: the Agenda, one page for tasks and events, three views (Oggi, Settimana, Mese: the «Lista d'ingresso» is not in it, a task with no date is Oggi's own). Online it is the planner as it was: the tasks alone. */
const VIEWS = [
  { path: 'scadenziario', label: 'Scadenziario', short: 'Scadenziario', icon: CalendarCheck },
  { path: 'prossimi', label: 'Prossimi giorni', short: 'Prossimi', icon: CalendarDays },
  { path: 'ingresso', label: "Lista d'ingresso", short: 'Ingresso', icon: Inbox },
];
const WORK_VIEWS = [
  { ...VIEWS[0], label: 'Oggi', short: 'Oggi' },
  { path: 'prossimi', label: 'Settimana', short: 'Settimana', icon: CalendarDays },
  { path: 'mese', label: 'Mese', short: 'Mese', icon: CalendarRange },
];

/** The planner view a path of the Agenda is, for the entry's «not in this view» notice; the month has no list under it. */
const ENTRY_VIEW: Record<string, TaskView> = { scadenziario: 'today', prossimi: 'upcoming' };

/** The views in the tabs' order, the trash after them (its way back is the tabs): the order of their slide (LC98). */
const orderOf = (views: typeof VIEWS) => [...views.map((view) => view.path), 'cestino'];

/** `Button variant="secondary"`'s look (LC110). Below `lg` `IconButton`'s square with the icon, the words for a screen
 *  reader (LC38): at 768 px the title, the tabs and both options in words do not fit one row (LC83). From `lg` the
 *  words in full. */
const HEADER_BUTTON = cn(buttonClassName('secondary'), 'max-lg:min-w-11 max-lg:px-0 md:max-lg:min-w-9');

/**
 * Opus's page (the planner): one compact header (LC83) — «Attività» once with the trash on its row, its three views
 * under it as tabs (LC130: «Scadenziario», Opus's home, «Prossimi giorni», «Lista d'ingresso»; «Raggruppa» is in
 * «Scadenziario» itself, over its rows);
 * from `md` it stays at the top while the view scrolls (LC27). On a phone the tabs are the bar at the screen's foot
 * (LC33) and the trash an icon beside the title. «Dossier» stays an entry of Work. The tasks' trash is a view of
 * its own, under its own title: a task's trash is on the task, not among the dossiers' (`/api/trash`).
 */
export function OpusPage() {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  // Learn has the same page at `/learn/attivita` (LC130), with its own tasks: the «studio» ones (`taskSection.ts`).
  // The Forum too, at `/forum/attivita` (Luca 27-11), with the «forum» ones.
  const under = (base: string) => pathname === base || pathname.startsWith(`${base}/`);
  const section: TaskSection = under(TASK_BASE.learn) ? 'learn' : under(TASK_BASE.forum) ? 'forum' : 'work';
  // Work's Agenda (desktop app): the gate says whether the events are there; unknown or absent, it is the planner.
  const gate = useWorkStatus(section === 'work');
  const workOn = section === 'work' && gate.state === 'present';
  const serverToday = workStore((s) => (s.gate.state === 'present' ? s.gate.status.today : null));
  const workToday = serverToday ?? todayInRome();
  const views = workOn ? WORK_VIEWS : VIEWS;
  const base = TASK_BASE[section];
  // The view's segment under the section's base: «scadenziario», «cestino», a tool that is coming.
  const viewPath = pathname.slice(base.length + 1).split('/')[0] ?? '';
  // The trash's link belongs to the three views; the tabs to them and to the trash, as its way back (#448). Neither on
  // the tools that are coming.
  const inView = views.some((view) => view.path === viewPath);
  const inTrash = viewPath === 'cestino';
  const inboxCount = plannerStore((s) => s.inboxCount);
  const tabs = useRef<HTMLDivElement>(null);
  const tabsShown = inView || inTrash;
  // On a phone the views' bar is held at the screen's foot: its room there (its height and the safe area under it,
  // `footBarStore`), so the notifications rise over it and the page keeps both free (LC85, Papiniano on #585). From md
  // the bar is in the header: no room.
  useLayoutEffect(() => {
    const bar = tabs.current;
    if (!tabsShown || !bar) return;
    const measure = () => setFootBarRoom(getComputedStyle(bar).position === 'fixed'
      ? Math.max(0, Math.round(document.documentElement.clientHeight - bar.getBoundingClientRect().top))
      : 0);
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(bar);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      setFootBarRoom(0);
    };
  }, [tabsShown]);
  /** Scrolled past the header, a change of view puts the scroller back where it sticks; above it, nothing moves. */
  const keepPlace = () => {
    // The frame's top, where the header sits before it sticks: the header itself reads where it is stuck.
    const mark = tabs.current?.closest<HTMLElement>('[data-page-width]');
    const scroller = mark ? scrollParentOf(mark) : null;
    if (!mark || !scroller) return;
    const stuckAt = mark.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    if (scroller.scrollTop > stuckAt) scroller.scrollTop = stuckAt;
  };
  return (
    <PageFrame
      // «Attività» over the three views (LC130); the trash and the tools that are coming keep their own name (L-37).
      title={inView ? (section === 'work' ? 'Agenda' : 'Attività') : pageName(pathname) ?? 'Attività'}
      kicker={section === 'learn' ? 'gymnasium' : section === 'forum' ? 'forum' : 'opus'}
      section={section === 'learn' ? 'gymnasium' : section === 'forum' ? 'forum' : 'opus'}
      className="h-full"
      // On a phone the options are icons beside the title (LC33, after Todoist: the title, then the list).
      actionBeside
      headerClassName={(inView || inTrash) ? 'sticky-veil md:flex-wrap md:gap-y-3 md:sticky md:top-[var(--phone-bar-offset,0px)] md:z-10 md:py-1.5' : undefined}
      beside={(inView || inTrash) && (
        // `SegmentedTabLinks` (LC110): each view has its address. On a phone the views are a bar at the screen's foot,
        // where the thumb is (LC33, after Todoist's «In arrivo · Oggi · Prossime»); from md a row of their own under the
        // title and the trash (LC130).
        <div
          ref={tabs}
          className={cn(
            'md:order-last md:basis-full',
            'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:border-t max-md:border-slate-200 max-md:bg-card max-md:px-3 max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-md:pt-1.5 max-md:dark:border-slate-800',
          )}
        >
          <SegmentedTabLinks
            label={section === 'learn' ? 'Viste di Learn' : section === 'forum' ? 'Viste del Forum' : 'Viste di Work'}
            size="sm"
            footBar
            onNavigate={keepPlace}
            className="w-full md:w-fit"
            // 13 px from md, as the section tabs; 12 under the icons of the bar at the foot (the consultant, LC111).
            tabClassName="whitespace-nowrap md:px-4 md:text-[13px]"
            links={views.map((view) => ({
              to: `${base}/${view.path}`,
              icon: <view.icon size={20} strokeWidth={1.75} />,
              label: (
                <span className="inline-flex items-baseline">
                  {/* One name at each width: the other is `display: none`, so a screen reader reads one too. */}
                  <span className="md:hidden">{view.short}</span>
                  <span className="hidden md:inline">{view.label}</span>
                  {/* The inbox's count, the one view with no group to carry it (LC83). */}
                  {view.path === 'ingresso' && viewPath === 'ingresso' && inboxCount !== null && inboxCount > 0 && (
                    <span data-tab-count className="ml-1.5 font-normal tabular-nums opacity-75">
                      <span className="sr-only">, </span>
                      {inboxCount}
                      <span className="sr-only">{inboxCount === 1 ? ' compito' : ' compiti'}</span>
                    </span>
                  )}
                </span>
              ),
            }))}
          />
        </div>
      )}
      action={inView && (<>
        <Link to={`${base}/cestino`} aria-label="Cestino dei compiti" className={HEADER_BUTTON}>
          <Trash2 size={15} aria-hidden />
          <span aria-hidden className="max-lg:hidden">Cestino</span>
        </Link>
      </>)}
    >
      {/* At least a screen tall: a view that mounts empty while it loads never shortens the page under the reader. It
          slides in from the side of its tab (LC98). */}
      {/* The avvisi hold the top of the Agenda's views, not the trash's; they do not slide with the view. */}
      {/* The one entry for an impegno (a task, a hearing, a term, a check), at the top of every view of the Agenda, the month
          too: it replaces the field and the buttons each view had. A task with no date would be in no view (the inbox is not
          in the tabs), so the entry proposes today's date, as the views' own fields did. */}
      {workOn && inView && (
        <div className="pb-4">
          <TaskSectionContext.Provider value="work">
            <QuickAddField key={workToday} view={ENTRY_VIEW[viewPath] ?? null} today={workToday} defaults={{ plannedDate: workToday }} />
          </TaskSectionContext.Provider>
        </div>
      )}
      {workOn && inView && <div className="pb-4"><AvvisiBand /></div>}
      <ViewSlide view={viewPath} order={orderOf(views)}>
        <div className={cn('min-h-[calc(100dvh-8rem)]', (inView || inTrash) && 'max-md:pb-24')}>
          <TaskSectionContext.Provider value={section}>{outlet}</TaskSectionContext.Provider>
        </div>
      </ViewSlide>
      {workOn && <WorkEventSheet />}
    </PageFrame>
  );
}
