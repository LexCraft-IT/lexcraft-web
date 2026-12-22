import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../../ui/IconButton';
import { removePracticeActWithUndo } from './practiceUndo';
import { scrollParentOf } from '../../../utils/scrollParent';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { dragAnnouncements } from './dragAnnouncements';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store/useAppStore';
import type { ArticleData } from '../../../types';
import { actHeading } from '../../../utils/sources';
import { countArticles, isBoundPractice } from '../../../utils/practice';
import { OVERVIEW_GRID } from './besideLayout';
import { PracticeActBlock } from './PracticeActBlock';
import { PracticeDecisionsSection } from './PracticeDecisionsSection';
import { writeActOrder } from './inDossier';
import { useHostDossier } from './readingHost';
import { useVariante } from '../../../spike/variante';
import { useIsDesktop } from '../../../hooks/useIsDesktop';

/**
 * How the column draws the practice (U2): the phone's column (its acts one under the other, as R3 left it), the
 * desktop's overview (a grid of panels, «Giurisprudenza» a strip under them) or the reading view's index (each act its
 * heading and its articles, one entry a line, beside the windows).
 */
export type PracticeLayout = 'phone' | 'overview' | 'index';

/** The room between the acts and before «Giurisprudenza»: the overview's grid gap, the index's entries, the phone's. */
const GAP: Record<PracticeLayout, string> = { phone: 'space-y-3', overview: 'space-y-6', index: 'space-y-4' };

export interface PracticeColumnProps {
  practiceId: string;
  onViewPdf: (urn: string) => void;
  onCrossReference: (articleNumber: string, normaData: ArticleData['norma_data']) => void;
  layout: PracticeLayout;
}

/**
 * Brings an opened row into view, its heading and its article together (LC133). The article's space may still be
 * growing from no height (`Expand`), so the row's own box is only its heading: the article is measured by its text, laid
 * out at its full height already. A row taller than the room under the act's sticky head comes to the top (`start`);
 * one that fits is brought in whole, its heading first (`nearest` on the row, then on the article).
 */
function revealOpenedRow(row: HTMLElement) {
  const controlled = row.querySelector('[aria-expanded][aria-controls]')?.getAttribute('aria-controls');
  const text = controlled ? document.getElementById(controlled) : null;
  const scroller = scrollParentOf(row);
  const room = (scroller ? scroller.clientHeight : window.innerHeight) - (parseFloat(getComputedStyle(row).scrollMarginTop) || 0);
  const top = row.getBoundingClientRect().top;
  const bottom = Math.max(row.getBoundingClientRect().bottom, text?.getBoundingClientRect().bottom ?? 0);
  if (bottom - top > room) {
    row.scrollIntoView({ block: 'start', behavior: 'auto' });
    return;
  }
  row.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  text?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
}

/** How long an opened row is followed while its space opens and its text arrives (LC133: about 220 + 90 ms measured). */
const FOLLOW_MS = 1000;
/** What the user does to move the page: the following stops, the page is theirs. */
const USER_MOVES = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const;

/**
 * Reveals an opened row now and again each time its size changes, for `FOLLOW_MS` or until the user moves the page: at
 * the reveal the row is still closed (its heading alone), its space then opens and its text comes later. Each pass is
 * `revealOpenedRow`, which does nothing once the row is in place. Returns the way to stop.
 */
function followOpenedRow(row: HTMLElement): () => void {
  revealOpenedRow(row);
  if (typeof ResizeObserver === 'undefined') return () => {};
  const observer = new ResizeObserver(() => {
    const controlled = row.querySelector('[aria-expanded][aria-controls]')?.getAttribute('aria-controls');
    const text = controlled ? document.getElementById(controlled) : null;
    // The text grows while the space around it is still held by its animation: watched too, once it is there.
    if (text) observer.observe(text);
    revealOpenedRow(row);
  });
  observer.observe(row);
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    USER_MOVES.forEach((type) => window.removeEventListener(type, stop, true));
  };
  const timer = window.setTimeout(stop, FOLLOW_MS);
  USER_MOVES.forEach((type) => window.addEventListener(type, stop, { capture: true, passive: true }));
  return stop;
}

/**
 * The practice's column (spec §3, D3; U2): its acts in their order — one under the other on a phone and in the index, a
 * grid of panels in the overview — reordered by drag (pointer and keyboard, as the dossier's acts); «Giurisprudenza»
 * follows them (§3.3). Outside the index it takes the practice's reveal (`takeReveal`, once, gotcha 14) and brings the
 * revealed row into view: the row is already open, the store opened it in the same step. The index draws no row to
 * open: `ReadingRow` takes the reveal there and opens the row's subject beside.
 */
export function PracticeColumn({ practiceId, onViewPdf, onCrossReference, layout }: PracticeColumnProps) {
  const practice = useAppStore((s) => s.practices.find((p) => p.id === practiceId));
  const reorderActs = useAppStore((s) => s.reorderActs);
  const takeReveal = useAppStore((s) => s.takeReveal);
  const hostDossier = useHostDossier();
  const revealKey = useAppStore((s) => (s.pendingReveal?.practiceId === practiceId ? s.pendingReveal.rowKey : null));
  const columnRef = useRef<HTMLDivElement>(null);
  // The row being followed after a reveal: outlives the effect (the reveal taken clears its key), stopped by the next one.
  const following = useRef<(() => void) | null>(null);
  useEffect(() => () => following.current?.(), []);
  const isIndex = layout === 'index';
  // «Lettura pulita» (Luca 27-11, «clicco sul 15 e la pagina scorre verso il basso»): one article at a time stands in the
  // same place as the one before; a reveal there moves the page only when the act's top is above the window.
  const variante = useVariante();
  const desktop = useIsDesktop();
  const inPlace = layout === 'overview' && desktop && variante === 'b' && !hostDossier;

  useEffect(() => {
    if (!revealKey || isIndex) return;
    // Taken in one step: a second invocation (StrictMode) finds nothing and does nothing.
    const taken = takeReveal(practiceId);
    if (!taken) return;
    const rows = columnRef.current?.querySelectorAll<HTMLElement>('[data-practice-row]') ?? [];
    const row = Array.from(rows).find((el) => el.dataset.practiceRow === taken.rowKey);
    // At once and only if the row is out of view (LC132): the act's arrows come one after the other, and the browser's
    // smooth scroll took 450–500 ms each time. The same for every reveal (a search that landed, a find match, the way back).
    if (!row) return;
    if (inPlace) {
      const act = row.closest<HTMLElement>('section.practice-act') ?? row;
      const scroller = scrollParentOf(act);
      const top = act.getBoundingClientRect().top - (scroller?.getBoundingClientRect().top ?? 0);
      if (scroller && top < 0) scroller.scrollTop += top - 16;
      return;
    }
    following.current?.();
    following.current = followOpenedRow(row);
  }, [revealKey, isIndex, practiceId, takeReveal, inPlace]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const acts = practice?.acts;
  const actIds = useMemo(() => (acts ?? []).map((a) => a.id), [acts]);
  // A5 (Luca 26-11, «i singoli articoli entrano in un marasma»): on a computer's overview, with more than one act, one act
  // at a time behind a row of tabs, each closing with «Annulla». The act shown is the one a landing search reveals (read
  // from the reveal's key, `practiceId/actId/…`, in the same render, so the row is there when the reveal is taken), else
  // the act last added, else the one chosen.
  // Luca 28-11: the «lettura pulita» is always in tabs, as a browser's, with one act too.
  const tabbed = layout === 'overview' && !hostDossier && (actIds.length > 1 || (variante === 'b' && desktop));
  const [chosenAct, setChosenAct] = useState<string | null>(null);
  const seenIds = useRef(actIds);
  const revealAct = revealKey?.split('/')[1];
  useEffect(() => {
    const added = actIds.find((id) => !seenIds.current.includes(id));
    seenIds.current = actIds;
    if (added) setChosenAct(added);
  }, [actIds]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- keeps the revealed act chosen after the reveal clears; derived state would drop it
  useEffect(() => { if (revealAct && actIds.includes(revealAct)) setChosenAct(revealAct); }, [revealAct, actIds]);
  const activeAct = !tabbed ? null
    : revealAct && actIds.includes(revealAct) ? revealAct
      : chosenAct && actIds.includes(chosenAct) ? chosenAct : actIds[actIds.length - 1];
  // What a screen reader hears while an act is dragged: its heading, never its id.
  const announcements = useMemo(() => {
    const heading = (id: string | number) => {
      const held = acts?.find((a) => a.id === String(id));
      return held ? actHeading(held.norma) : '';
    };
    return dragAnnouncements(heading);
  }, [acts]);

  if (!practice) return null;

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    reorderActs(practiceId, actIds.indexOf(String(active.id)), actIds.indexOf(String(over.id)));
    // A dossier's «Lettura» (LC55): the dossier takes the order too, as «Fonti» writes it.
    const moved = acts?.find((a) => a.id === String(active.id));
    if (hostDossier && moved) writeActOrder(hostDossier.id, practiceId, moved.key);
  };

  return (
    // The bar of practices floats over the results area (`fixed bottom-6`, §5): the column keeps its
    // last row clear of it (§3.4), the bar's measured height (`--practice-bar-height`, set by
    // `SearchPanel` from `PracticeBar`; it grows when the chips wrap) plus its 24 px offset and a
    // 12 px margin. Without the bar (the phone, the bar hidden) the fallback keeps today's 96 px.
    <div
      ref={columnRef}
      data-testid="practice-column"
      data-layout={layout}
      // A dossier's table (LC54) has no bar under it.
      className={cn(GAP[layout], !isBoundPractice(practice) && 'pb-[calc(var(--practice-bar-height,3.75rem)+2.25rem)]')}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        accessibility={{
          announcements,
          // In the overview's grid the arrows to the sides move an act too.
          screenReaderInstructions: {
            draggable: `Per spostare l'atto premi Spazio, poi le frecce${layout === 'overview' ? '' : ' su e giù'}, e di nuovo Spazio per lasciarlo; Esc annulla.`,
          },
        }}
      >
        {tabbed && (
          <div role="group" aria-label="Atti di questa ricerca" data-testid="practice-act-tabs" className="mb-5 flex flex-wrap items-end gap-1 border-b border-slate-200 dark:border-slate-800">
            {practice.acts.map((act) => {
              const on = act.id === activeAct;
              const heading = actHeading(act.norma);
              const count = countArticles(act.articles);
              return (
                <div key={act.id} className={cn('-mb-px flex items-center rounded-t-md border border-b-0 pr-1 transition-colors', on ? 'border-slate-200 bg-card dark:border-slate-800' : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-900')}>
                  {/* bare-button: a tab of the search's acts, its name in the reading type and its count. */}
                  <button type="button" aria-pressed={on} onClick={() => setChosenAct(act.id)} className="flex min-h-10 items-baseline gap-2 rounded-tl-md py-2 pl-4 pr-1 text-left">
                    <span className={cn('max-w-[18rem] truncate font-serif text-[17px]', on ? 'text-slate-900 dark:text-slate-50' : 'text-slate-600 dark:text-slate-400')}>{heading}</span>
                    {/* One act: the table's heading says the count already («1 atto · 2 articoli»). */}
                    {practice.acts.length > 1 && <span className="text-xs text-slate-500 dark:text-slate-400">{count === 1 ? '1 articolo' : `${count} articoli`}</span>}
                  </button>
                  <IconButton size="sm" aria-label={`Chiudi ${heading}`} icon={<X aria-hidden />} onClick={() => removePracticeActWithUndo(practiceId, act.id)} />
                </div>
              );
            })}
          </div>
        )}
        <SortableContext items={actIds} strategy={layout === 'overview' ? rectSortingStrategy : verticalListSortingStrategy}>
          <div data-testid="practice-acts" className={tabbed ? GAP.overview : layout === 'overview' ? OVERVIEW_GRID : GAP[layout]}>
            {practice.acts.filter((act) => !tabbed || act.id === activeAct).map((act) => (
              <PracticeActBlock
                key={act.id}
                practiceId={practiceId}
                act={act}
                onViewPdf={onViewPdf}
                onCrossReference={onCrossReference}
                layout={layout}
                inTabs={tabbed}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <PracticeDecisionsSection practiceId={practiceId} layout={layout} />
    </div>
  );
}
