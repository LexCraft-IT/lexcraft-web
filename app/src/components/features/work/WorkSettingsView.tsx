import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { cn } from '../../../lib/utils';
import { Select } from '../../ui/Select';
import { WORK_LISTS, type WorkListName } from '../../../types/work';
import { WorkHolidaysPanel } from './WorkHolidaysPanel';
import { WorkListsPanel } from './WorkListsPanel';
import { WorkRulesPanel } from './WorkRulesPanel';
import { WorkTemplatesPanel } from './WorkTemplatesPanel';

const VIEWS = [
  { id: 'regole', label: 'Regole dei termini' },
  { id: 'festivita', label: 'Festività e sospensione' },
  { id: 'liste', label: 'Liste dello studio' },
  { id: 'modelli', label: 'Modelli di compito' },
] as const;
type ViewId = (typeof VIEWS)[number]['id'];

/** «Regole e liste»: the register's settings. The sub-view (and the list) live in the address, so a reload keeps them. */
export function WorkSettingsView() {
  const [params, setParams] = useSearchParams();
  const view: ViewId = VIEWS.find((v) => v.id === params.get('vista'))?.id ?? 'regole';
  const listParam = params.get('elenco') as WorkListName | null;
  const list: WorkListName = listParam && WORK_LISTS.includes(listParam) ? listParam : 'persons';

  const go = (next: ViewId) => setParams((p) => { const q = new URLSearchParams(p); q.set('vista', next); return q; }, { replace: true });
  const goList = (next: WorkListName) => setParams((p) => { const q = new URLSearchParams(p); q.set('vista', 'liste'); q.set('elenco', next); return q; }, { replace: true });

  // Focus follows a change of sub-view to its heading (not on the first draw: the page's own heading has it then).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    document.getElementById('work-settings-sub')?.focus();
  }, [view]);

  return (
    <section aria-labelledby="work-view-heading" className="grid gap-4">
      <h2 id="work-view-heading" tabIndex={-1} data-focus-fallback className="font-serif text-xl font-medium text-ink-900 outline-none dark:text-ink-50">Regole e liste</h2>
      <div className="md:hidden">
        <Select size="lg" label="Sezione" value={view} onChange={(e) => go(e.target.value as ViewId)}>
          {VIEWS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
        </Select>
      </div>
      <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
        <nav aria-label="Sezioni delle impostazioni" className="hidden md:block">
          <ul className="grid gap-1">
            {VIEWS.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  aria-current={v.id === view ? 'page' : undefined}
                  onClick={() => go(v.id)}
                  className={cn(
                    'min-h-11 w-full rounded-[4px] px-3 text-left text-sm',
                    v.id === view ? 'bg-ink-100 font-semibold text-ink-900 dark:bg-ink-800 dark:text-ink-50' : 'text-ink-700 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-900',
                  )}
                >
                  {v.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          {view === 'regole' && <WorkRulesPanel />}
          {view === 'festivita' && <WorkHolidaysPanel />}
          {view === 'liste' && <WorkListsPanel list={list} onList={goList} />}
          {view === 'modelli' && <WorkTemplatesPanel />}
        </div>
      </div>
    </section>
  );
}
