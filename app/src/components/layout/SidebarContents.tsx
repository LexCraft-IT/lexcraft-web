import { BookOpen, MessagesSquare, PenLine, Route, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { appStore, useAppStore } from '../../store/useAppStore';
import { corpusPractices, practiceCountLine, practiceCounts, type Practice } from '../../utils/practice';
import { actHeading } from '../../utils/sources';
import { CLOSE_TABLE, closePracticeWithUndo } from '../features/practice/practiceUndo';
import { IconButton } from '../ui/IconButton';
import { articleDiscussionService } from '../../services/articleDiscussionService';
import { corsiService } from '../../services/corsiService';
import type { CommunityFeedItem } from '../../types/community';
import type { CorsoInLista } from '../../types/corsi';
import { count, rowTitle } from '../features/bulletin/feedLabels';
import { MATERIA_LABEL } from '../features/studia/studiaLabels';
import { coursePath, examPath, nextStepLabel } from '../features/studia/corsi/corsiLabels';
import { simulationPath } from '../features/studia/tracce/tracceLabels';
import { listDrafts } from '../features/studia/simulazione/simulationDraft';
import { momentOf } from '../features/studia/simulazione/simulationClock';
import { EmptyState } from '../ui/EmptyState';
import { cn } from '../../lib/utils';
import { NavGroup, NavItem } from './SidebarNav';
import { SIDEBAR_SMALL_TEXT } from './sidebarText';
import { useSidebarRead } from './sidebarReads';
import type { SidebarLayout } from './sidebarWidth';

/**
 * What the web bar shows of the section one is in (T200, Guglielmo 16/12: the room the search left «può essere usato per
 * valorizzare learn e forum»). Drawn with words only (the wide bar and the phone's drawer): the rail keeps its icons.
 * Every row is one of the bar's entries (`NavItem`), with its line under the word; a list with nothing in it says so
 * (`EmptyState`), a read that fails says it in one line. Only the services the pages already use, no route of their own.
 */

/** The Community's discussions, one at `/forum/community/:id` (`CommunityThreadView`'s, not imported: it is a page's). */
const COMMUNITY = '/forum/community';
/** How many rows a list of the bar shows. */
const ROWS = 5;

interface ContentsProps {
  layout: SidebarLayout;
  /** Whether the bar is in sight with its words, on the web: the drawer open, not the rail, the surface known (review). */
  live: boolean;
  userId: string | undefined;
  onNavigate: () => void;
}

/** A list of the bar with nothing in it: the states' voice, at the start of the bar's column. */
function Empty({ title, description }: { title: string; description: string }) {
  return <EmptyState variant="generic" align="start" title={title} description={description} className="px-3 pb-1" />;
}

/** A read that failed, in one line. */
function Failed({ what }: { what: string }) {
  return <p className={cn('px-3 py-1 text-[11px] font-medium', SIDEBAR_SMALL_TEXT)}>{what} non si leggono ora.</p>;
}

/** The discussions the reader opened or replied to, the latest active first: two reads of the Community's feed, merged. */
async function readFollowed(): Promise<CommunityFeedItem[]> {
  const [mine, replied] = await Promise.all([
    articleDiscussionService.feed({ mine: true, limit: ROWS }),
    articleDiscussionService.feed({ participated: true, limit: ROWS }),
  ]);
  const byId = new Map<string, CommunityFeedItem>();
  for (const item of [...mine.data, ...replied.data]) if (!item.deleted) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt)).slice(0, ROWS);
}

/** The Forum's «Discussioni che segui»: the reader's own and those where they replied. */
export function ForumFollowed({ layout, live, userId, onNavigate }: ContentsProps) {
  const { pathname } = useLocation();
  const read = useSidebarRead(`forum-followed:${userId ?? ''}`, readFollowed, live && !!userId, pathname);
  if (layout === 'rail') return null;
  return (
    <NavGroup name="Discussioni che segui" heading layout={layout}>
      {read.state === 'failed' && <Failed what="Le discussioni" />}
      {read.state === 'ready' && read.value.length === 0 && (
        <Empty title="Nessuna discussione" description="Apri o rispondi a una discussione nella Community: la ritrovi qui." />
      )}
      {read.state === 'ready' && read.value.map((item) => (
        <NavItem
          key={item.id}
          to={`${COMMUNITY}/${encodeURIComponent(item.id)}`}
          icon={MessagesSquare}
          label={rowTitle(item)}
          detail={[count(item.replyCount, 'risposta', 'risposte'), item.materia ? MATERIA_LABEL[item.materia] : null].filter(Boolean).join(' · ')}
          onClick={onNavigate}
          layout={layout}
        />
      ))}
    </NavGroup>
  );
}


/** Learn's «Percorsi in corso» (behind `lingo_courses`): each course under way with its next step; one whose next step is
 *  the exam is listed with the simulations. */
export function LearnCourses({ layout, live, userId, onNavigate, on }: ContentsProps & { on: boolean }) {
  const { pathname } = useLocation();
  const read = useSidebarRead(`learn-courses:${userId ?? ''}`, () => corsiService.list(), on && live && !!userId, pathname);
  if (!on || layout === 'rail') return null;
  const going = read.state === 'ready' ? read.value.filter((c) => c.stato === 'in-corso' && c.prossimo?.tipo !== 'esame').slice(0, ROWS) : [];
  return (
    <NavGroup name="Percorsi in corso" heading layout={layout}>
      {read.state === 'failed' && <Failed what="I percorsi" />}
      {read.state === 'ready' && going.length === 0 && (
        <Empty title="Nessun percorso in corso" description="Un percorso si apre da Percorsi, su una materia: i moduli arrivano qui." />
      )}
      {going.map((course) => (
        <NavItem key={course.id} to={coursePath(course.id)} icon={Route} label={course.titolo} detail={nextStepLabel(course)} onClick={onNavigate} layout={layout} />
      ))}
    </NavGroup>
  );
}

/**
 * Learn's «Simulazioni d'esame»: the courses whose next step is the final exam (`lingo_courses`) and the essays on exam
 * traces kept in this browser (`lingo_traces`), each with its state. Nothing when both switches are off.
 */
export function LearnSimulations({ layout, live, userId, onNavigate, courses, traces }: ContentsProps & { courses: boolean; traces: boolean }) {
  // The page's address: a move reads the drafts again (an essay begun or handed in shows at the next move).
  const { pathname } = useLocation();
  const read = useSidebarRead(`learn-courses:${userId ?? ''}`, () => corsiService.list(), courses && live && !!userId, pathname);
  if ((!courses && !traces) || layout === 'rail') return null;
  const exams = courses && read.state === 'ready' ? read.value.filter((c): c is CorsoInLista & { prossimo: { tipo: 'esame'; id: string } } => c.prossimo?.tipo === 'esame') : [];
  const drafts = traces ? listDrafts() : [];
  const ready = !courses || read.state !== 'loading';
  const rows = exams.length + drafts.length;
  return (
    <NavGroup name="Simulazioni d’esame" heading layout={layout}>
      {exams.slice(0, ROWS).map((course) => (
        <NavItem key={course.id} to={examPath(course.id, course.prossimo.id)} icon={PenLine} label={course.titolo} detail="Esame finale del percorso" onClick={onNavigate} layout={layout} />
      ))}
      {drafts.slice(0, Math.max(0, ROWS - exams.length)).map((draft) => (
        <NavItem
          key={draft.trace.id}
          to={simulationPath(draft.trace.id)}
          icon={PenLine}
          label={draft.trace.titolo}
          detail={draft.deliveredAt === null ? `In corso, scade ${momentOf(draft.startedAt + draft.durationSeconds * 1000)}` : `Consegnata ${momentOf(draft.deliveredAt)}`}
          onClick={onNavigate}
          layout={layout}
        />
      ))}
      {/* The courses unread and no essay: a failure, not an empty list. */}
      {courses && read.state === 'failed' && rows === 0 && <Failed what="Le simulazioni" />}
      {ready && rows === 0 && !(courses && read.state === 'failed') && (
        <Empty
          title="Nessuna simulazione"
          description={traces ? 'Scegli una traccia d’esame e simula la prova: la ritrovi qui.' : 'Finiti i moduli di un percorso, l’esame finale è qui.'}
        />
      )}
    </NavGroup>
  );
}

/** «Codice civile · 3 articoli» for a table of one act; «2 atti · 4 articoli · 1 sentenza» for more. */
function readingLine(practice: Practice): string {
  const counts = practiceCounts(practice);
  if (counts.acts !== 1) return practiceCountLine(counts);
  return [actHeading(practice.acts[0].norma), practiceCountLine({ ...counts, acts: 0 })].filter(Boolean).join(' · ');
}

/** How many open readings the bar lists; the others are on the search page's table. */
const READINGS = 4;

/**
 * «Letture aperte» (T200), at the top of the web bar, small: the reading tables open in this browser («Ricerca del 16
 * dicembre», with the act and how many articles). A press opens the table again on the search page; its × closes it, with
 * «Annulla» (`closePracticeWithUndo`). With none open it is not drawn; with words only.
 */
export function OpenReadings({ layout, onNavigate }: { layout: SidebarLayout; onNavigate: () => void }) {
  const practices = useAppStore(useShallow((s) => corpusPractices(s.practices)));
  const activeId = useAppStore((s) => s.activePracticeId);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (layout === 'rail' || practices.length === 0) return null;
  const shown = practices.slice(0, READINGS);
  const more = practices.length - shown.length;
  const open = (id: string) => {
    appStore.getState().setActivePractice(id);
    if (pathname !== '/') navigate('/');
    onNavigate();
  };
  return (
    <div className="flex shrink-0 flex-col px-3 pb-2">
      <NavGroup name="Letture aperte" heading layout={layout}>
        {shown.map((practice) => {
          const current = pathname === '/' && practice.id === activeId;
          const line = readingLine(practice);
          return (
            <div
              key={practice.id}
              className={cn(
                'flex w-full shrink-0 items-center rounded-full transition-colors duration-(--dur-pop) hover:bg-slate-100 dark:hover:bg-slate-800',
                layout === 'drawer' ? 'h-11' : 'h-9',
                current && 'bg-primary-50 shadow-xs dark:bg-primary-900/25',
              )}
            >
              {/* bare-button: a row of the bar drawn as its entries (icon, word, the line under it). */}
              <button
                type="button"
                aria-label={`Apri ${practice.label}, ${line}`}
                aria-current={current ? 'true' : undefined}
                onClick={() => open(practice.id)}
                className="flex h-full min-w-0 flex-1 items-center gap-3 pl-3 text-left focus-visible:outline-none"
              >
                <span className="grid h-5 w-5 shrink-0 place-items-center">
                  <BookOpen size={18} strokeWidth={1.5} aria-hidden className={current ? 'text-slate-900 dark:text-slate-50' : 'text-slate-600 dark:text-slate-400'} />
                </span>
                <span aria-hidden className={cn('min-w-0 flex-1 truncate whitespace-nowrap text-sm', current ? 'font-semibold text-slate-900 dark:text-slate-50' : 'font-medium text-slate-800 dark:text-slate-300')}>
                  {practice.label}
                  <span className={cn('block truncate text-[11px] font-medium leading-none', SIDEBAR_SMALL_TEXT)}>{line}</span>
                </span>
              </button>
              <IconButton size="sm" variant="quiet" onClick={() => closePracticeWithUndo(practice.id)} aria-label={`${CLOSE_TABLE}: ${practice.label}`} icon={<X aria-hidden />} />
            </div>
          );
        })}
        {more > 0 && <p className={cn('px-3 pt-0.5 text-[11px] font-medium', SIDEBAR_SMALL_TEXT)}>{more === 1 ? 'e un’altra sul tavolo' : `e altre ${more} sul tavolo`}</p>}
      </NavGroup>
    </div>
  );
}
