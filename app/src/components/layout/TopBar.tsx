import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store/useAppStore';
import { FOCUS_RING } from '../../constants/interactions';
import { pageName } from '../../features/sections/pageNames';
import { PALETTE_SHORTCUT, SEARCH_ISLAND_ID, ISLAND_FOCUS, ISLAND_HINT, ISLAND_LENS, ISLAND_PLACEHOLDER, ISLAND_SHAPE, ISLAND_SURFACE, ISLAND_TEXT } from '../../utils/searchFieldControl';
import type { Section } from '../../features/sections/sections';
import { workStore } from '../features/work/workStore';
import { useShownHere } from '../../hooks/useSurface';

/**
 * The text of the page's title (the first `h1` in the scroller, or the name a deeper view gives in `data-bar-leaf`), followed as the page draws or replaces it: the
 * breadcrumb's last step on a page deeper than its list («Dossier › Pratica 2026/14»).
 */
function usePageHeading(scroller: HTMLElement | null, resetKey: string): string {
  const [heading, setHeading] = useState('');
  useEffect(() => {
    if (!scroller) return undefined;
    const read = () => setHeading(scroller.querySelector('[data-bar-leaf]')?.getAttribute('data-bar-leaf') || scroller.querySelector('h1')?.textContent?.trim() || '');
    read();
    const observer = new MutationObserver(read);
    observer.observe(scroller, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [scroller, resetKey]);
  return heading;
}

/** The segments of an address that name a list: `/pratiche/42` → `/pratiche`, `/work/atti/7` → `/work/atti`. */
function listOf(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean);
  // Learn's planner is Work's one level down (LC130): `/learn/attivita/ingresso` is a list, as `/work/ingresso`.
  if (parts[0] === 'learn' && parts[1] === 'attivita') return `/${parts.slice(0, 3).join('/')}`;
  return parts[0] === 'work' || parts[0] === 'learn' || parts[0] === 'labs' ? `/${parts.slice(0, 2).join('/')}` : `/${parts[0] ?? ''}`;
}

/**
 * `field`: the search page's own field, compact, in the place of the search button (its words open the menu).
 * The bar over every page from `lg` (LC21, the prototype of 12 November): where the reader is, as a path («Work ›
 * Dossier › Pratica 2026/14»), and on its right the search, compact (it opens the menu, ⌘K), the version's news and
 * the page's two controls, «Commenti» and «Tutto schermo», which until 1.19.0 floated over the page. The search page
 * keeps its own bar, its field.
 */
/** The field's widest (the lists' column under the bar) and the air it keeps from the bar's controls (the bar's gap). */
const FIELD_MAX = 768;
const FIELD_AIR = 12;

/**
 * L-75: where the search's field may stand in the bar, measured against the controls actually drawn at its right
 * («Novità» after a release, «Commenti», «Tutto schermo»): centred on the pill when it fits, else moved left just enough
 * to keep clear of them (Papiniano, #599: a fixed room let the field cover «Novità»). In the bar's own coordinates.
 */
function useFieldRoom(bar: HTMLElement | null, controls: HTMLElement | null) {
  const [room, setRoom] = useState<{ left: number; width: number } | null>(null);
  useEffect(() => {
    if (!bar || !controls || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const b = bar.getBoundingClientRect();
      const c = controls.getBoundingClientRect();
      const start = parseFloat(getComputedStyle(bar).paddingLeft) || 0;
      const end = (c.width > 0 ? c.left - b.left : b.width - start) - FIELD_AIR;
      const width = Math.max(0, Math.min(FIELD_MAX, end - start));
      setRoom({ left: Math.max(start, Math.min(b.width / 2 - width / 2, end - width)), width });
    };
    measure();
    // The window's width moves the bar; a control coming or going («Novità») moves the controls.
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    observer.observe(controls);
    return () => observer.disconnect();
  }, [bar, controls]);
  return room;
}

export function TopBar({ section, pathname, search = '', scroller, actions, onSearch, field }: { section: Section; pathname: string; search?: string; scroller: HTMLElement | null; actions: ReactNode; onSearch: () => void; field?: ReactNode }) {
  const paletteOpen = useAppStore((s) => s.commandPaletteOpen);
  const workGate = workStore((s) => s.gate.state);
  // The search page is «Ricerca» in every section, as the sidebar names it (LC48).
  // Learn calls its dossiers as its sidebar does (Luca 27-11): «Dossier di studio», not Work's «Pratiche».
  const named = pathname === '/' ? 'Ricerca' : pageName(pathname);
  // On the web every dossier is di studio (G-775, G-776): the list is named so from any section.
  const studyOnly = !useShownHere()('practices');
  const studied = (section.id === 'gymnasium' || studyOnly) && /^\/pratiche(\/|$)/.test(pathname) ? 'Dossier di studio' : named;
  // A page named as its section is not named twice («Work › Work»).
  const page = studied === section.name ? undefined : studied;
  // On the web the search is no section's (T200): its page is «Ricerca» alone, not «Forum › Ricerca».
  const searchAlone = pathname === '/' && studyOnly;
  const list = listOf(pathname);
  // Deeper than its list: a further segment, or a query that opens one item of it (`/pratiche?dossier=…`).
  // Never on the search page, whose `h1` is the desk's greeting or a practice's name, not a step of the path.
  const deeper = pathname !== '/' && page !== undefined && (pathname.replace(/\/$/, '') !== list || search.length > 1);
  const heading = usePageHeading(scroller, pathname + search);
  const leaf = deeper && heading && heading !== page ? heading : null;
  const [bar, setBar] = useState<HTMLDivElement | null>(null);
  const [controls, setControls] = useState<HTMLDivElement | null>(null);
  const room = useFieldRoom(bar, controls);

  return (
    <div
      ref={setBar}
      data-testid="top-bar"
      data-palette-bar=""
      className={cn(
        'relative hidden h-[52px] shrink-0 items-center gap-3 border-b border-slate-200 px-6 lg:grid dark:border-slate-800',
        // LC141: three columns, the path · the search · the controls. The middle one is flexible (2fr: a fixed
        // `minmax(0,22rem)` was taken to its 22 rem first, Papiniano at e4088e23), the pill in it at most 22 rem; the path
        // may shrink to 0 and clip; the controls never go below their whole width (`max-content`). Centred while the
        // controls fit their 1fr, a little to the left when they need more.
        'grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(max-content,1fr)]',
        // L-75: while the search's field is in the bar, the field takes the path's place; the path fades (`paletteOpen`).
      )}
    >
      {/* The path in the first column, clipped to it (`overflow-hidden`: its least width is 0, LC141). */}
      {/* Luca 26-11: the path fades out as the island grows over it and back as it shrinks, never cut under it. From the
          store's own flag, not a selector: every browser, at once. */}
      <nav aria-label="Percorso" data-bar-path="" aria-hidden={paletteOpen || undefined} className={cn('min-w-0 overflow-hidden transition-opacity', paletteOpen && 'pointer-events-none opacity-0')}>
        <ol className="flex min-w-0 items-center gap-2 whitespace-nowrap leading-8 text-[13px] text-ink-500 dark:text-ink-400">
          {/* The section is where one is, not a way somewhere (Luca 28-11: «Work» always led to the Scadenziario). The
              sections are changed from the sidebar's tabs. */}
          {/* Luca 4 Dec 2026: with Work (the desktop app) «Work» leads to the Quadro; elsewhere, or on the Quadro, it is a word. */}
          {!searchAlone && <li className="shrink-0">
            {section.id === 'opus' && workGate === 'present' && !/^\/work\/quadro(\/|$)/.test(pathname)
              ? <Link to="/work/quadro" className={cn('rounded-sm hover:text-ink-900 dark:hover:text-ink-50', FOCUS_RING)}>{section.name}</Link>
              : section.name}
          </li>}
          {page && (
            /* With a leaf after it the page never shrinks under its word (it overlapped the leaf, Luca 28-11). */
            <li className={cn('flex items-center gap-2', leaf ? 'shrink-0' : 'min-w-0')}>
              {!searchAlone && <ChevronRight aria-hidden size={12} className="shrink-0 text-ink-400 dark:text-ink-500" />}
              {leaf ? (
                <Link to={list} className={cn('shrink-0 rounded-sm hover:text-ink-900 dark:hover:text-ink-50', FOCUS_RING)}>{page}</Link>
              ) : (
                <span aria-current="page" className="truncate font-medium text-ink-900 dark:text-ink-50">{page}</span>
              )}
            </li>
          )}
          {leaf && (
            <li className="flex min-w-0 items-center gap-2">
              <ChevronRight aria-hidden size={12} className="shrink-0 text-ink-400 dark:text-ink-500" />
              {/* Three steps at most, the last cut at 16 rem: the path never reaches the search. */}
              <span aria-current="page" title={leaf} className="max-w-64 truncate font-medium text-ink-900 dark:text-ink-50">{leaf}</span>
            </li>
          )}
        </ol>
      </nav>
      {/* LC40 (Luca: «in alto devo avere centrale la barra di ricerca … effetto espansione Dynamic Island»): the search in
          the bar's middle, on every page; the menu grows out of it (`CommandPalette`). */}
      <div data-bar-search="" className="flex min-w-0 justify-center">
      {field ?? <button
        id={SEARCH_ISLAND_ID}
        data-compact=""
        type="button"
        // As the phone's bar: focused first (Safari does not focus a clicked button), so the menu gives the focus back here.
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          onSearch();
        }}
        // The phone's name too: the placeholder words are not the button's purpose.
        aria-label="Apri il menu di ricerca"
        aria-keyshortcuts="Meta+K Control+K"
        className={cn(
          // LC81: the panel's field's shape, type and lens.
          'w-full min-w-0 max-w-[22rem] overflow-hidden transition-colors', ISLAND_SHAPE, ISLAND_TEXT, ISLAND_HINT, ISLAND_SURFACE,
          ISLAND_FOCUS,
        )}
      >
        <Search aria-hidden className={ISLAND_LENS} />
        <span className="truncate">{ISLAND_PLACEHOLDER}</span>
        <kbd aria-hidden className="ml-auto rounded border border-slate-200 px-1.5 py-0.5 font-mono text-[11px] text-slate-500 dark:border-slate-700">{PALETTE_SHORTCUT}</kbd>
      </button>}
      </div>
      {/* One box for the controls, measured for the field's room; the bar's gap between them, as before. */}
      <div ref={setControls} className="flex shrink-0 items-center gap-3 justify-self-end [&>*]:shrink-0">{actions}</div>
      {/* L-75: the search's field, grown out of the pill (`CommandPalette`) to both sides, in the room the controls leave
          (`useFieldRoom`). After them in the page's order, so Tab goes from the field to the lists under the bar. */}
      <div
        data-palette-slot=""
        style={room ? { left: room.left, width: room.width } : undefined}
        className={cn('absolute inset-y-0 flex items-center empty:hidden', !room && 'left-1/2 w-[min(48rem,calc(100%-22rem))] -translate-x-1/2')}
      />
    </div>
  );
}
