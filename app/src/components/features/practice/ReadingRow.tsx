import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { FOCUS_RING } from '../../../constants/interactions';
import { cn } from '../../../lib/utils';
import { appStore, useAppStore } from '../../../store/useAppStore';
import { FIND_WINDOW_ESTIMATED_HEIGHT, FIND_WINDOW_MARGIN, FIND_WINDOW_WIDTH, setFindWindowDefaultPlace } from '../../../utils/findWindowControl';
import { MAX_BESIDE, besideRefOfRow, practiceCounts, type BesideRef, type Practice } from '../../../utils/practice';
import { scrollParentOf } from '../../../utils/scrollParent';
import { workspaceOrigin } from '../../../utils/workspaceOrigin';
import { FOCUS_BUTTON_CLEARANCE } from '../../layout/PageFrame';
import { INDEX_WIDTH, MIN_WINDOW_WIDTH, RAIL_WIDTH, WINDOW_GAP, bancoPanelWidth, stripWidth, windowSizes } from './besideLayout';
import { WindowStrip } from './WindowStrip';
import { WindowPanelContext, type WindowPanel } from './windowPanel';
import { usePanelClosed, useVariante } from '../../../spike/variante';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { useHostDossier } from './readingHost';
import { PracticeTable, type PracticeTableProps } from './PracticeTable';
import { useHostedPractice } from './readingHost';
import { ReadingWindow } from './ReadingWindow';

const NO_WINDOWS: BesideRef[] = [];

/** The gap, in pixels, between two pinned elements still read as one stack (`space-y-3` is 12). */
const PINNED_GAP = 16;

/** The practice header, the first act's heading and the pinned reading bar. */
const FIRST_GROUP = 3;

const INDEX_ID = 'reading-row-index';

/** A row's column is as tall as the viewport less the margins above and below it, and holds its
 *  place while the table beside it scrolls (the windows are in-flow columns, spec §4). */
const COLUMN_FRAME = 'sticky top-4 h-app-row flex-none';

/**
 * The row's width, kept current by a `ResizeObserver`. The search page is a `full` page (U1): the row takes the frame's
 * width with or without a window beside, and never reaches past it — it did while the page held the results area to
 * `ReaderLayout`'s `max-w-5xl`, now gone. Before it is measured, the results area's width.
 */
function useRowWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(() => workspaceOrigin().width);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const measured = el.getBoundingClientRect().width;
      if (measured > 0) setWidth(measured);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/** A control the keyboard reaches (the overlay's first, the table's first). */
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The overview's place in the page's scroller, one per practice, kept while the reading view is on screen and given
 * back when its last window closes (U2): the reading view is usually shorter than the overview, and the browser clamps
 * the scroller to it. Followed on `scroll` while the overview is drawn — read after the switch, it would already be
 * clamped. Entering the reading view, the scroller goes to its top: the index starts there, and the windows hold their
 * place at the top of the page whatever the scroll (a clamped place could open a long index in the middle).
 */
function useOverviewScroll(rootRef: RefObject<HTMLElement | null>, practiceId: string | undefined, reading: boolean) {
  const kept = useRef(new Map<string, number>());
  const was = useRef<{ practiceId: string | undefined; reading: boolean }>({ practiceId, reading });
  useLayoutEffect(() => {
    const root = rootRef.current;
    const scroller = root ? scrollParentOf(root) : null;
    const samePractice = was.current.practiceId === practiceId;
    const back = samePractice && was.current.reading && !reading;
    const into = samePractice && !was.current.reading && reading;
    was.current = { practiceId, reading };
    if (!scroller || !practiceId) return undefined;
    if (back && kept.current.has(practiceId)) scroller.scrollTop = kept.current.get(practiceId) as number;
    if (into) scroller.scrollTop = 0;
    if (reading) return undefined;
    const follow = () => { kept.current.set(practiceId, scroller.scrollTop); };
    follow();
    scroller.addEventListener('scroll', follow, { passive: true });
    // Taken away in the commit that draws the reading view, before the browser clamps the scroller to it.
    return () => scroller.removeEventListener('scroll', follow);
  }, [rootRef, practiceId, reading]);
}

/**
 * The practice's table with its windows beside it, in the results area (spec §4), in two views (U2, L-61). With no
 * window, the overview: the table takes the area, its acts a grid of panels. With windows, the reading view: the table
 * becomes a narrow index on the left (`INDEX_WIDTH`) and the windows share the rest (`besideLayout`); on an area too
 * narrow for that the index folds into a rail that opens it as an overlay over the windows. A row the practice reveals
 * meanwhile opens beside — there is no row to open in place. Only the active practice's windows are drawn: switching
 * practice hides them, returning shows them (D9). Gives the find window its default place, clear of the windows'
 * headers (§4.4).
 */
export function ReadingRow(props: Omit<PracticeTableProps, 'layout' | 'concealed'>) {
  const practice = useHostedPractice(props.practiceId);
  const revealPending = useAppStore((s) => practice !== undefined && s.pendingReveal?.practiceId === practice.id);
  const windows = practice?.beside ?? NO_WINDOWS;
  const count = Math.min(windows.length, MAX_BESIDE);
  const reading = count > 0;

  const rootRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const railButtonRef = useRef<HTMLButtonElement>(null);
  const width = useRowWidth(rootRef);
  // Spike (scrivania), variant B: one window on a decision takes the index's room for its panel.
  const variante = useVariante();
  // «Lettura pulita» (ramo banco): no index beside the windows — each window has its own row of commands; the table stays
  // mounted, hidden, for the act blocks hold the structure window and Study Mode.
  const isDesktop = useIsDesktop();
  const hostDossier = useHostDossier();
  const banco = variante === 'b' && isDesktop && !hostDossier;
  // One panel for the article windows (Giurisprudenza, Note…), following the one pressed last: the chosen window while it
  // is open, else the newest article window. A decision's window does not take it.
  const articleIds = windows.slice(0, MAX_BESIDE).filter((w) => w.kind === 'article').map((w) => w.id);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const activeId = chosenId !== null && articleIds.includes(chosenId) ? chosenId : (articleIds.at(-1) ?? null);
  // Only an article's window asks (a decision's keeps its title bar and the panel stays where it was).
  const activate = useCallback((windowId: string) => setChosenId(windowId), [setChosenId]);
  const [panelHost, setPanelHost] = useState<HTMLElement | null>(null);
  // The reading view's columns, side by side: the rail, the index (which the rail's button closes and opens, never over a
  // window), the row of windows and, in the «lettura pulita», the shared panel.
  // Open of itself while the windows still fit beside it; narrower, closed, until the reader opens or closes it.
  const [indexChoice, setIndexChoice] = useState<boolean | null>(null);
  // By itself the index is open while the windows (two, at most, count for this) still have their least beside it.
  const need = Math.max(1, Math.min(count, 2));
  const indexOpen = indexChoice ?? stripWidth(width, true) >= need * MIN_WINDOW_WIDTH + (need - 1) * WINDOW_GAP;
  const withIndex = !banco && reading;
  // «A margine» closed (the windows' switch, ⌘.): no shared panel, its room to the windows.
  const [marginClosed] = usePanelClosed();
  // The panel's width as it would be open: the room it has; closed, it keeps its place in the tree, hidden, at no width.
  const fullText = useAppStore((s) => s.settings.textWidth === 'full');
  const panelRoom = banco && reading ? bancoPanelWidth(width, articleIds.length > 0, count, fullText) : 0;
  const panelWidth = marginClosed ? 0 : panelRoom;
  const sizes = windowSizes(stripWidth(width, indexOpen, withIndex) - panelWidth, count);
  const windowPanel = useMemo<WindowPanel | null>(
    () => (banco && reading ? { host: panelRoom > 0 ? panelHost : null, room: panelRoom > 0, activeId, activate } : null),
    [banco, reading, panelRoom, panelHost, activeId, activate],
  );
  useOverviewScroll(rootRef, practice?.id, reading);

  // In the reading view a row the practice reveals (a search that landed, a pick in the structure window, the act's
  // arrows, a find match, the way back) opens beside, in place of the oldest window: the index draws no row to open in
  // place, and the overview's column takes the reveal only while it is on screen. Taken once (gotcha 14).
  const practiceId = practice?.id;
  const takeReveal = useAppStore((s) => s.takeReveal);
  const openBeside = useAppStore((s) => s.openBeside);
  // The row the reveal opened in the hidden overview is closed again: its subject is in a window, and many reveals (a
  // find stepping through its matches) would otherwise mount as many readers when the overview comes back.
  const setRowOpen = useAppStore((s) => s.setRowOpen);
  useEffect(() => {
    if (!reading || !revealPending || !practiceId) return;
    const taken = takeReveal(practiceId);
    const held = appStore.getState().practices.find((p) => p.id === practiceId);
    const ref = taken && held ? besideRefOfRow(held, taken.rowKey) : null;
    if (!taken || !ref) return;
    openBeside(practiceId, ref);
    setRowOpen(taken.rowKey, false);
  }, [reading, revealPending, practiceId, takeReveal, openBeside, setRowOpen]);

  // A view changed under the focus — the control that had it went with the old view (a row's button, an entry's ✕, a
  // link inside an open row) — would leave it on the page's body. It goes to the newest window in the reading view, to
  // the table's first control in the overview; «Chiudi» then hands it to the subject's row when it can.
  const focusView = useRef(reading);
  useLayoutEffect(() => {
    if (focusView.current === reading) return;
    focusView.current = reading;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    const target = reading
      ? Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-window-id]') ?? []).at(-1)
      : tableRef.current?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus({ preventScroll: true });
  }, [reading]);

  // The find window's default place (spec §4.4), asked when it opens: right-aligned in its target
  // column and under whatever is pinned at the column's top, never over a control: the practice
  // header, the first act's heading (sticky from `md`), an open row's reading toolbar pinned under it
  // (all marked `data-pinned-head`), and every window's header. The target is the table's column in
  // the overview, the first window's body in the reading view (beside the index or the rail: the index
  // is narrower than the find window, and holds no text).
  const readingRef = useRef(reading);
  useEffect(() => {
    readingRef.current = reading;
  });
  useEffect(() => {
    setFindWindowDefaultPlace(() => {
      const root = rootRef.current;
      if (!root) return null;
      const inReading = readingRef.current;
      const column = (inReading ? root.querySelector('[data-reading-window-body]') : tableRef.current)?.getBoundingClientRect();
      if (!column) return null;
      let bottom = Math.max(column.top, 0);
      for (const header of root.querySelectorAll('[data-reading-window-header]')) {
        bottom = Math.max(bottom, header.getBoundingClientRect().bottom);
      }
      // The pinned stack, followed from the top: each element that starts where the last one ends
      // (a few pixels of gap allowed) is under the window's way.
      const target = inReading ? root.querySelector('[data-reading-window-body]') : tableRef.current;
      const pinned = [...(target?.querySelectorAll('[data-pinned-head]') ?? [])]
        .map((el) => el.getBoundingClientRect())
        .sort((x, y) => x.top - y.top);
      const base = bottom;
      const stack: DOMRect[] = [];
      for (const rect of pinned) {
        if (rect.top <= bottom + PINNED_GAP && rect.bottom > bottom) {
          stack.push(rect);
          bottom = rect.bottom;
        }
      }
      // A stack so deep that the window would run off the screen (several acts folded one under the
      // other, each heading pinned): only the first group counts — the practice header, the first
      // act's heading and the pinned bar — and the window may sit over the headings below them.
      if (bottom + 8 + FIND_WINDOW_ESTIMATED_HEIGHT > window.innerHeight) {
        bottom = stack.slice(0, FIRST_GROUP).reduce((low, rect) => Math.max(low, rect.bottom), base);
      }
      return { x: Math.max(column.left, column.right - FIND_WINDOW_WIDTH - FIND_WINDOW_MARGIN), y: bottom + 8 };
    });
    return () => setFindWindowDefaultPlace(null);
  }, []);

  return (
    <div
      ref={rootRef}
      data-testid="reading-row"
      data-banco={banco ? '' : undefined}
      className="relative flex w-full items-start"
    >
      {/* Before the table, so the table keeps its place among the children and its one instance as the view changes:
          the act blocks hold the structure window and Study Mode, which a pick from them must not unmount. */}
      {withIndex && practice && (
        <div data-testid="reading-row-rail" className={COLUMN_FRAME} style={{ width: RAIL_WIDTH }}>
          {/* bare-button: the index's rail, a column the row's height with the count and the vertical word; it opens and closes the index in place. */}
          <button
            ref={railButtonRef}
            type="button"
            aria-expanded={indexOpen}
            aria-controls={INDEX_ID}
            aria-label={indexOpen ? `Chiudi l'indice della pratica ${practice.label}` : `Apri l'indice della pratica ${practice.label}`}
            title={indexOpen ? "Chiudi l'indice" : `Pratica ${practice.label}`}
            onClick={() => setIndexChoice(!indexOpen)}
            data-testid="practice-rail"
            className={cn(
              'flex h-full w-full flex-col items-center gap-2 rounded-lg border border-slate-200 bg-card py-3 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
              FOCUS_RING,
            )}
          >
            {indexOpen ? <PanelLeftClose size={16} aria-hidden /> : <PanelLeftOpen size={16} aria-hidden />}
            <RailCount practice={practice} />
            <span aria-hidden className="text-sm font-medium [writing-mode:vertical-rl]">{indexOpen ? 'Indice' : 'Pratica'}</span>
          </button>
        </div>
      )}
      <div
        ref={tableRef}
        id={INDEX_ID}
        data-testid="reading-row-table"
        data-view={reading ? 'index' : 'overview'}
        // Closed, the index stays mounted, hidden: what its act blocks hold (the structure window, Study Mode) stays open.
        hidden={(banco && reading) || (withIndex && !indexOpen)}
        // Alone in the row it ends at the frame's right edge: its header and the act's pinned heading keep clear of
        // the full-screen button, which floats there in full screen (the last window keeps its own, `clearTopRight`).
        className={cn('min-w-0', reading ? 'flex-none px-4' : cn('w-full', FOCUS_BUTTON_CLEARANCE))}
        style={reading ? { width: INDEX_WIDTH } : undefined}
      >
        <PracticeTable {...props} layout={reading ? 'index' : 'overview'} concealed={(banco && reading) || (withIndex && !indexOpen)} />
      </div>
      <WindowPanelContext.Provider value={windowPanel}>
        {practice && reading && (
          <WindowStrip
            practiceId={practice.id}
            windows={windows.slice(0, MAX_BESIDE)}
            windowWidth={sizes.width}
            render={(ref, index) => (
              <ReadingWindow
                practiceId={practice.id}
                besideRef={ref}
                onCrossReference={props.onCrossReference}
                onViewPdf={props.onViewPdf}
                // The right-hand window ends under Layout's full-screen toggle (fixed, top right).
                clearTopRight={index === count - 1}
              />
            )}
          />
        )}
      </WindowPanelContext.Provider>
      {panelRoom > 0 && (
        // The shared panel: the active window's article draws its tabs here (`ArticleTabContent`). «A margine» closed:
        // hidden, its room to the windows, what it holds kept.
        <div data-testid="reading-row-panel" hidden={marginClosed} className={cn(COLUMN_FRAME, 'pl-4')} style={{ width: panelWidth }}>
          <div data-layout="overview" data-banco-window="" className="h-full min-w-0">
            <section className="practice-act h-full overflow-hidden rounded-lg border shadow-sm border-slate-200 bg-card dark:border-slate-700 dark:bg-slate-800">
              <div ref={setPanelHost} data-reading-row-panel-host="" className="relative h-full overflow-y-auto overscroll-contain px-3 pb-[calc(var(--practice-bar-height,3.75rem)+2.25rem)]" />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

// The rail's count: what is on the table, the texts to read (articles and decisions).
function RailCount({ practice }: { practice: Practice }) {
  const { articles, decisions } = practiceCounts(practice);
  return (
    <span data-testid="practice-rail-count" className="rounded-full bg-slate-100 px-1.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-slate-700 dark:text-slate-200">
      {articles + decisions}
    </span>
  );
}
