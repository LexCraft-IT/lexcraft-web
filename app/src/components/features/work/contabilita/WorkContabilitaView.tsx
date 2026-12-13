import { useSearchParams } from 'react-router-dom';
import type { WorkScope } from '../../../../types/work';
import { SegmentedTabPanel, SegmentedTabs } from '../../../ui/SegmentedTabs';
import { WorkHeading } from '../WorkHeading';
import { WorkScopeSelect } from '../addebiti/WorkScopeSelect';
import { WorkRiepilogoPanel } from './WorkRiepilogoPanel';
import { WorkDaFatturarePanel } from './WorkDaFatturarePanel';
import { WorkDocumentsPanel } from './WorkDocumentsPanel';
import { WorkVociPanel } from './WorkVociPanel';

export const CONTABILITA_TABS = [
  { id: 'riepilogo', label: 'Riepilogo' },
  { id: 'da-fatturare', label: 'Da fatturare' },
  { id: 'voci', label: 'Voci' },
  { id: 'parcelle', label: 'Parcelle e incassi' },
] as const;
export type ContabilitaTab = (typeof CONTABILITA_TABS)[number]['id'];
const ORDER = CONTABILITA_TABS.map((tab) => tab.id);
const SCOPES: ReadonlyArray<WorkScope> = ['firm', 'mine'];

/**
 * `/work/contabilita` (T169, spec 2026-12-13-work-contabilita-design.md §1.1): the firm's time, fees and collections in
 * one window, where «Ore», «Da fatturare» and «Compensi» were three. The tab and the scope are in the address
 * (`?scheda=`, `?di=mine`), so the old addresses lead to their tab and a reload stays where it was. The scope is chosen
 * once, above the tabs, and holds for all four.
 */
export function WorkContabilitaView() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('scheda');
  const tab: ContabilitaTab = ORDER.find((id) => id === asked) ?? 'riepilogo';
  const askedScope = params.get('di');
  const scope: WorkScope = SCOPES.find((s) => s === askedScope) ?? 'firm';
  const set = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(params);
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  return (
    <section aria-labelledby="work-view-heading" className="grid gap-4">
      <WorkHeading title="Contabilità" same />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SegmentedTabs
          label="Sezioni della contabilità"
          panelId="contabilita-panel"
          tabs={CONTABILITA_TABS}
          value={tab}
          onChange={(id) => set('scheda', id, 'riepilogo')}
          className="w-full overflow-x-auto sm:w-auto"
          tabClassName="shrink-0 px-3"
        />
        <WorkScopeSelect value={scope} onChange={(value) => set('di', value, 'firm')} />
      </div>
      <SegmentedTabPanel panelId="contabilita-panel" order={ORDER} value={tab} className="grid gap-3">
        {tab === 'riepilogo' && <WorkRiepilogoPanel scope={scope} />}
        {tab === 'da-fatturare' && <WorkDaFatturarePanel scope={scope} />}
        {tab === 'voci' && <WorkVociPanel scope={scope} />}
        {tab === 'parcelle' && <WorkDocumentsPanel scope={scope} />}
      </SegmentedTabPanel>
    </section>
  );
}
