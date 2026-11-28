/**
 * «Letto di recente» on the Scrivania (L-87): the last five rows of the Cronologia, as the desk's lists, and the way to
 * the whole page. Luca 27-11: two tabs, «Pila» (the sheets on the desk) and «Lista» (the longer history, a row each with
 * its time); the tab chosen is remembered in this browser. Nothing is drawn while it is read, when it is empty or when it cannot be read (logged: the history is
 * a convenience).
 */
import { useEffect, useId, useState } from 'react';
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

const SHOWN = 5;
/** «Lista»: the longer history (Luca 27-11). */
const LIST_SHOWN = 15;
type View = 'pila' | 'lista';
const VIEWS = [{ id: 'pila', label: 'Pila' }, { id: 'lista', label: 'Lista' }] as const;
const ORDER: View[] = ['pila', 'lista'];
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
  const panelId = useId();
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

  const open = (item: SearchHistoryItem) => {
    const identity = item.decision_key ? identityFromKey(item.decision_key) : null;
    if (identity) openDecision(identity, { fromLink: true });
    else triggerSearch(searchParamsOf(item));
    navigate('/');
  };

  // The banco (A4, Luca 26-11): the last three texts as sheets on the desk, the newest in front and whole, the two
  // before it peeking out above with their names; the two older ones a short list under it. One list for a reader.
  const [front, ...rest] = rows.slice(0, SHOWN);
  const peeks = rest.slice(0, 2);
  const older = rest.slice(2);
  const sheet = 'w-full rounded-md bg-card text-left shadow-md ring-1 ring-slate-900/5 transition-transform ease-out dark:ring-white/5';

  return (
    <section className="mt-12 max-md:mt-10" aria-labelledby="scrivania-recenti">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 max-md:mb-2">
        <h2 id="scrivania-recenti" className="font-serif text-2xl font-medium text-slate-900 max-md:text-xl dark:text-slate-50">Letto di recente</h2>
        <SegmentedTabs size="sm" label="Come vedere la cronologia" tabs={VIEWS} value={view} onChange={choose} panelId={panelId} />
      </div>
      <SegmentedTabPanel panelId={panelId} order={ORDER} value={view}>
      {view === 'pila' ? (
      <ul className="flex flex-col">
        <li className="relative z-10 order-3">
          {/* bare-button: the front sheet, the last text read, whole: a click takes it up again. */}
          <button className={cn(sheet, 'group block px-8 py-7 hover:-translate-y-0.5 max-md:px-5 max-md:py-5')} onClick={() => open(front)}>
            <span className="block text-sm text-slate-500 dark:text-slate-400">{kindOf(front)}{timeOf(front) && ` · letto alle ${timeOf(front)}`}</span>
            <span className="mt-2 block font-serif text-[40px] font-medium leading-[1.05] tracking-tight text-slate-900 max-md:text-[30px] dark:text-slate-50">{historyLabel(front)}</span>
            {actHeadingOf(front) && <span className="mt-1 block truncate font-serif text-xl italic text-slate-500 dark:text-slate-400">{actHeadingOf(front)}</span>}
            <span className="mt-6 flex items-center justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
              <span className={buttonClassName('primary', 'md')}>Riprendi</span>
            </span>
          </button>
        </li>
        {peeks.map((item, i) => (
          <li key={item.id} className={cn('relative -mb-3 origin-top', i === 0 ? 'z-[5] order-2 scale-[.97]' : 'z-[1] order-1 scale-[.94]')}>
            {/* bare-button: a sheet behind, only its name showing above the front one. */}
            <button className={cn(sheet, 'flex h-[54px] items-start gap-3 px-7 pt-3 hover:-translate-y-1')} onClick={() => open(item)}>
              <span className="truncate font-serif text-lg text-slate-900 dark:text-slate-50">{historyLabel(item)}</span>
              <span className="shrink-0 pt-1 text-xs text-slate-500 dark:text-slate-400">{timeOf(item)}</span>
            </button>
          </li>
        ))}
        {older.map((item, i) => (
          <li key={item.id} className={cn('order-4', i === 0 && 'mt-6')}>
            {/* bare-button: a row of the list that is a whole option, the citation and its act. */}
            <button className={rowClassName} onClick={() => open(item)}>
              <span className="hidden w-36 shrink-0 text-sm text-slate-500 sm:block dark:text-slate-400">{kindOf(item)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-serif text-[19px] text-slate-900 max-md:text-[17px] dark:text-slate-50">{historyLabel(item)}</span>
                {actHeadingOf(item) && <span className="block truncate text-sm text-slate-500 dark:text-slate-400">{actHeadingOf(item)}</span>}
              </span>
              <ArrowUpRight aria-hidden="true" size={16} className="shrink-0 text-slate-400 transition-colors group-hover:text-primary-600" />
            </button>
          </li>
        ))}
      </ul>
      ) : (
        <ul className="border-b border-slate-200 dark:border-slate-800">
          {rows.map((item) => (
            <li key={item.id}>
              {/* bare-button: a row of the list that is a whole option, the time, the citation and its act. */}
              {/* One line (Luca 28-11, as «Riprendi»): the time, the citation, its act at the right. */}
              <button className={cn(rowClassName, 'py-2 max-md:py-2')} onClick={() => open(item)}>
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
      <div className="mt-4 flex justify-end">
        <Link to="/history" className={buttonClassName('link')}>Tutta la cronologia</Link>
      </div>
    </section>
  );
}
