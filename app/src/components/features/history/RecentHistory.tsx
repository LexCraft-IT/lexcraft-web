/**
 * «Letto di recente» on the Scrivania (L-87): the last five rows of the Cronologia, as the desk's lists, and the way to
 * the whole page. Luca 27-11: two tabs, «Pila» (the sheets on the desk) and «Lista» (the longer history, a row each with
 * its time); the tab chosen is remembered in this browser. Nothing is drawn while it is read, when it is empty or when it cannot be read (logged: the history is
 * a convenience).
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { getHistory, type SearchHistoryItem } from '../../../services/historyService';
import { identityFromKey } from '../../../utils/decisionLinks';
import { isAuthenticated } from '../../../services/authService';
import { buttonClassName } from '../../ui/buttonStyles';
import { SegmentedTabPanel, SegmentedTabs } from '../../ui/SegmentedTabs';
import { actHeadingOf, HISTORY_PUT_BACK_EVENT, historyLabel, isRowShown, kindOf, searchParamsOf, timeOf } from './historyRows';
import { cn } from '../../../lib/utils';

// The pile (Luca 28-11): the last six texts, nothing under it.
const SHOWN = 6;
/** «Lista»: the longer history (Luca 27-11). */
const LIST_SHOWN = 15;
type View = 'pila' | 'lista';
const VIEWS = [{ id: 'pila', label: 'Pila' }, { id: 'lista', label: 'Lista' }] as const;
const ORDER: View[] = ['pila', 'lista'];
// The left edge of the whole sheet and of the strip of the others: one margin.
const SHEET_PAD = 'px-8 max-md:px-5';
const VIEW_KEY = 'lexcraft.scrivania.recenti';
// A convenience of this browser: a private window or blocked storage just starts on «Pila».
const savedView = (): View => {
  try { return localStorage.getItem(VIEW_KEY) === 'lista' ? 'lista' : 'pila'; } catch { return 'pila'; }
};

export function RecentHistory({ rowClassName }: { rowClassName: string }) {
  const [rows, setRows] = useState<SearchHistoryItem[]>([]);
  const navigate = useNavigate();
  const triggerSearch = useAppStore((s) => s.triggerSearch);
  const openDecision = useAppStore((s) => s.openDecision);
  const [view, setView] = useState<View>(savedView);
  // The pile: the pointer or the focus on it, and the sheet whole (0 = the newest).
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const panelId = useId();
  // The panel never gets shorter than the tallest view it has shown (Luca 4 Dec 2026: «la pagina si sposta da sola» from
  // «Pila» to «Lista»): scrolled to the bottom, a shorter view took the page's height from under the reader and the
  // scroller clamped, 18 px of jump. The height held is a floor, only ever raised, read after each draw of a view.
  const hold = useRef<HTMLDivElement>(null);
  const floor = useRef(0);
  useLayoutEffect(() => {
    const box = hold.current;
    if (!box) return;
    // Set on the element itself (no render): the floor is only a minimum height, read from the view drawn now.
    const natural = box.firstElementChild?.getBoundingClientRect().height ?? 0;
    if (natural > floor.current) {
      floor.current = Math.ceil(natural);
      box.style.minHeight = `${floor.current}px`;
    }
  }, [view, rows]);
  const choose = (next: View) => {
    setView(next);
    try { localStorage.setItem(VIEW_KEY, next); } catch { /* the choice lasts the page */ }
  };

  useEffect(() => {
    // The history is per user: nothing to read without a login.
    if (!isAuthenticated()) return;
    let live = true;
    // A few more than shown: rows removed behind an «Annulla» still on screen are left out.
    const read = () => getHistory(LIST_SHOWN * 2, 0)
      .then((all) => {
        if (!live) return;
        // The same text read twice is one row here, the latest (the whole page keeps every reading).
        const seen = new Set<string>();
        setRows(all.filter((r) => {
          if (!isRowShown(r) || (r.decision_key && !identityFromKey(r.decision_key))) return false;
          const key = `${kindOf(r)}|${historyLabel(r)}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).slice(0, LIST_SHOWN));
      })
      .catch((err) => console.error('history: reading the recent rows failed', err));
    void read();
    window.addEventListener(HISTORY_PUT_BACK_EVENT, read);
    return () => { live = false; window.removeEventListener(HISTORY_PUT_BACK_EVENT, read); };
  }, []);

  if (rows.length === 0) return null;

  const open_ = (item: SearchHistoryItem) => {
    const identity = item.decision_key ? identityFromKey(item.decision_key) : null;
    if (identity) openDecision(identity, { fromLink: true });
    else triggerSearch(searchParamsOf(item));
    navigate('/');
  };

  // The pile (Luca 28-11): the last six texts as sheets, the newest in front. One sheet is whole at a time: the one under
  // the pointer or the focus (else the last one, else the front); the others show their name. Only transform, clip-path
  // and opacity move (`pila.css`): every sheet has the full height, always in the layout.
  const sheets = rows.slice(0, SHOWN);
  const slotOf = (idx: number) => sheets.length - 1 - idx; // the oldest at the top
  const shown = open ? active : 0;
  const sheet = 'h-full w-full rounded-md bg-card text-left shadow-md ring-1 ring-slate-900/5 dark:ring-white/5';

  // A sheet whole: what, when, its name, its act and the way back in.
  const wholeSheet = (item: SearchHistoryItem) => {
    const label = historyLabel(item);
    const act = actHeadingOf(item);
    // The act only when it says more than the title does («reg. (UE) 2016/679» is already in the title).
    const actShown = act && !label.toLowerCase().includes(act.toLowerCase()) ? act : '';
    const resume = <span className={cn(buttonClassName('primary', 'md'), 'ml-auto shrink-0')}>Riprendi</span>;
    return (
      <span data-sheet-whole="" className={cn(SHEET_PAD, 'block py-5 max-md:py-4')}>
        <span className="flex items-center gap-3">
          <span className="min-w-0 truncate text-xs text-slate-500 dark:text-slate-400">{kindOf(item)}{timeOf(item) && ` · letto alle ${timeOf(item)}`}</span>
          {!actShown && resume}
        </span>
        <span className="mt-1 block font-serif text-[36px] font-medium leading-[1.05] tracking-tight text-slate-900 max-md:text-[28px] dark:text-slate-50">{label}</span>
        {actShown && (
          <span className="mt-2 flex items-center gap-3">
            <span className="min-w-0 truncate font-serif text-xl italic text-slate-500 dark:text-slate-400">{actShown}</span>
            {resume}
          </span>
        )}
      </span>
    );
  };

  return (
    <section className="mt-12 max-md:mt-10" aria-labelledby="scrivania-recenti">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 max-md:mb-2">
        <h2 id="scrivania-recenti" className="font-serif text-2xl font-medium text-slate-900 max-md:text-xl dark:text-slate-50">Letto di recente</h2>
        <SegmentedTabs size="sm" label="Come vedere la cronologia" tabs={VIEWS} value={view} onChange={choose} panelId={panelId} />
      </div>
      <div ref={hold}>
      <SegmentedTabPanel panelId={panelId} order={ORDER} value={view}>
      {view === 'pila' ? (
      <ul
        data-pila-v2="" data-open={open || undefined}
        className="grid" style={{ ['--gaps' as string]: sheets.length - 1 }}
        onPointerEnter={() => setOpen(true)}
        onPointerLeave={() => { setOpen(false); setActive(0); }}
        onFocus={() => setOpen(true)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); setActive(0); } }}
      >
        {sheets.map((item, idx) => (
          <li
            key={item.id} data-sheet="" data-active={idx === shown || undefined} data-below={slotOf(idx) > slotOf(shown) || undefined}
            style={{ zIndex: slotOf(idx) + 1, ['--s' as string]: slotOf(idx), ['--i' as string]: idx }}
            onPointerEnter={() => setActive(idx)} onFocus={() => setActive(idx)}
          >
            {/* bare-button: a sheet of the pile, whole when it is the active one, its name only otherwise: a click takes it up again. */}
            <button className={sheet} onClick={() => open_(item)}>
              <span data-sheet-compact="" aria-hidden="true" className={cn(SHEET_PAD, 'absolute inset-x-0 top-0 flex items-start gap-3 pt-2')}>
                <span className="truncate font-serif text-lg text-slate-900 dark:text-slate-50">{historyLabel(item)}</span>
                <span className="shrink-0 pt-1 text-xs text-slate-500 dark:text-slate-400">{timeOf(item)}</span>
              </span>
              {wholeSheet(item)}
            </button>
          </li>
        ))}
      </ul>
      ) : (
        <ul className="border-b border-slate-200 dark:border-slate-800">
          {rows.map((item) => (
            <li key={item.id}>
              {/* bare-button: a row of the list that is a whole option, on one line (Luca 28-11): the time, the citation, its act. */}
              <button className={cn(rowClassName, 'py-2 max-md:py-2')} onClick={() => open_(item)}>
                <span className="w-11 shrink-0 text-sm tabular-nums text-slate-500 dark:text-slate-400">{timeOf(item)}</span>
                <span className="min-w-0 flex-1 truncate font-serif text-[17px] text-slate-900 dark:text-slate-50">{historyLabel(item)}</span>
                <span className="max-w-[45%] shrink-0 truncate text-sm text-slate-500 dark:text-slate-400">{actHeadingOf(item) || kindOf(item)}</span>
                <ArrowUpRight aria-hidden="true" size={16} className="shrink-0 text-slate-400 transition-colors group-hover:text-primary-600" />
              </button>
            </li>
          ))}
        </ul>
      )}
      </SegmentedTabPanel>
      </div>
      <div className="mt-4 flex justify-end">
        <Link to="/history" className={buttonClassName('link')}>Tutta la cronologia</Link>
      </div>
    </section>
  );
}
