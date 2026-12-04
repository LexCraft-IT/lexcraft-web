import { Users, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { MenuButton } from '../../ui/MenuButton';
import { workService } from '../../../services/workService';
import { WORK_AREAS } from '../../../types/work';
import { useWorkLoad } from './WorkAgendaRead';
import type { AgendaFilter } from './useWorkAgenda';
import { AREA_LABEL } from './workLabels';

const TRIGGER = cn(buttonClassName('secondary'), 'gap-2');

/**
 * «Per persona» and «Per area» of the Agenda (the week's and the month's events): a choice in a menu, kept in the address,
 * and «Tutti» to clear it. They filter the events only: a task has neither a person nor an area.
 */
export function AgendaFilters({ filter, onChange }: { filter: AgendaFilter; onChange: (next: Partial<AgendaFilter>) => void }) {
  const persons = useWorkLoad(() => workService.list('persons'), 'persons');
  const active = filter.person !== '' || filter.area !== '';
  return (
    <div role="group" aria-label="Filtra gli eventi" className="flex flex-wrap items-center gap-2">
      <MenuButton
        label={filter.person ? `Per persona: ${filter.person}` : 'Per persona'}
        align="left"
        triggerClassName={TRIGGER}
        menuClassName="max-h-72 w-64 overflow-y-auto"
        heading={persons.failed ? 'Non riesco a leggere le persone.' : persons.data?.length === 0 ? 'Nessuna persona in elenco.' : undefined}
        items={[
          { label: 'Tutte le persone', checked: filter.person === '', onSelect: () => onChange({ person: '' }) },
          ...(persons.data ?? []).map((item) => ({ label: item.value, checked: filter.person === item.value, onSelect: () => onChange({ person: item.value }) })),
        ]}
      >
        <Users size={16} aria-hidden /> {filter.person || 'Per persona'}
      </MenuButton>
      <MenuButton
        label={filter.area ? `Per area: ${AREA_LABEL[filter.area]}` : 'Per area'}
        align="left"
        triggerClassName={TRIGGER}
        items={[
          { label: 'Tutte le aree', checked: filter.area === '', onSelect: () => onChange({ area: '' }) },
          ...WORK_AREAS.map((area) => ({ label: AREA_LABEL[area], checked: filter.area === area, onSelect: () => onChange({ area }) })),
        ]}
      >
        {filter.area ? AREA_LABEL[filter.area] : 'Per area'}
      </MenuButton>
      {active && (
        <Button variant="quiet" size="lg" className="gap-1" onClick={() => onChange({ person: '', area: '' })}>
          <X size={16} aria-hidden /> Togli i filtri
        </Button>
      )}
      {active && <p className="basis-full text-xs text-slate-600 dark:text-slate-400">Con un filtro si vedono solo gli eventi: i compiti non hanno persona né area.</p>}
    </div>
  );
}
