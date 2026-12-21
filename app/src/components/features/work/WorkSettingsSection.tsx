import { useLocation, useNavigate } from 'react-router-dom';
import { SegmentedTabPanel, SegmentedTabs } from '../../ui/SegmentedTabs';
import { useChosenTabInView } from '../../ui/useChosenTabInView';
import { WORK_LISTS, type WorkListName } from '../../../types/work';
import { WorkHolidaysPanel } from './WorkHolidaysPanel';
import { WorkListsPanel } from './WorkListsPanel';
import { WorkRulesPanel } from './WorkRulesPanel';
import { WorkTemplatesPanel } from './WorkTemplatesPanel';
import { WorkExcelPanel } from './excel';
import { DocumentTemplatesPanel } from './modelli';
import { WorkStudioPanel } from './studio';
import { WORK_SETTINGS_PARTS, workSettingsViewOf, type WorkSettingsView } from './workSettingsParts';

const PANEL_ID = 'work-settings-panel';
const TABS = WORK_SETTINGS_PARTS.map((part) => ({ id: part.view, label: part.name }));
const ORDER = WORK_SETTINGS_PARTS.map((part) => part.view);

/**
 * What «Work» holds in Impostazioni: the register's rules, holidays, lists and task templates (they were «Regole e
 * liste», a tab of Work). The part is the address's hash (`#work-liste`, the page's own anchors, its section and heading
 * are the page's) and the open list is `?elenco=`, so a reload keeps both; one panel at a time, as the panels share
 * their heading's id. The page draws this only where Work is (`useWorkStatus`), so the web never has it.
 */
export function WorkSettingsSection() {
  const location = useLocation();
  const navigate = useNavigate();
  const view = workSettingsViewOf(location.hash);
  // On a phone the strip scrolls sideways: the tab in use comes into view.
  const strip = useChosenTabInView<HTMLDivElement>(view);
  const listParam = new URLSearchParams(location.search).get('elenco') as WorkListName | null;
  const list: WorkListName = listParam && WORK_LISTS.includes(listParam) ? listParam : 'courts';

  // In place (`replace`, the page's state kept): «Indietro» still goes back to where Impostazioni was opened from.
  const go = (next: WorkSettingsView, elenco?: WorkListName) => {
    const search = new URLSearchParams(location.search);
    if (elenco) search.set('elenco', elenco);
    else search.delete('elenco');
    const part = WORK_SETTINGS_PARTS.find((p) => p.view === next)!;
    navigate({ search: search.toString() ? `?${search}` : '', hash: `#${part.id}` }, { replace: true, state: location.state });
  };

  return (
    <div className="grid gap-4">
      <div ref={strip} className="min-w-0">
      <SegmentedTabs
        tabs={TABS}
        value={view}
        onChange={(next) => go(next, next === 'liste' && list !== 'courts' ? list : undefined)}
        label="Regole e liste di Work"
        panelId={PANEL_ID}
        size="sm"
        className="w-full overflow-x-auto md:w-fit"
        tabClassName="whitespace-nowrap"
      />
      </div>
      <SegmentedTabPanel panelId={PANEL_ID} order={ORDER} value={view}>
        {view === 'regole' && <WorkRulesPanel />}
        {view === 'festivita' && <WorkHolidaysPanel />}
        {view === 'liste' && <WorkListsPanel list={list} onList={(next) => go('liste', next)} />}
        {view === 'modelli' && <WorkTemplatesPanel />}
        {view === 'documenti' && <DocumentTemplatesPanel />}
        {view === 'studio' && <WorkStudioPanel />}
        {view === 'excel' && <WorkExcelPanel />}
      </SegmentedTabPanel>
    </div>
  );
}
