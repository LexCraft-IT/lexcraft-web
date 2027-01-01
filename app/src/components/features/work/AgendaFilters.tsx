import { useEffect } from 'react';
import { Users, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { MenuButton } from '../../ui/MenuButton';
import { WORK_AREAS } from '../../../types/work';
import type { AgendaFilter } from './useWorkAgenda';
import { memberLabel, useWorkMembers } from './useWorkMembers';
import { AREA_LABEL } from './workLabels';

const TRIGGER = cn(buttonClassName('secondary'), 'gap-2');

/**
 * «Per persona» and «Per area» of the Agenda (the week's and the month's events): a choice in a menu, kept in the address,
 * and «Tutti» to clear it. They filter the events only: a task has neither a person nor an area. A person is a member of
 * the firm: the events he answers for (his own, or his practice's when the event names nobody). `tasksStay`: the view keeps
 * its tasks under a filter (the week's «Planner»), and the line under the filters says that instead.
 */
export function AgendaFilters({ filter, onChange, tasksStay = false }: { filter: AgendaFilter; onChange: (next: Partial<AgendaFilter>) => void; tasksStay?: boolean }) {
  const people = useWorkMembers();
  const chosen = people.members.find((member) => member.id === filter.person);
  const chosenName = chosen ? memberLabel(chosen) : null;
  // An address that names no member (an old link with a name, a member gone) is dropped: never an empty Agenda unexplained.
  const stale = filter.person !== '' && !people.loading && !people.failed && !chosen;
  useEffect(() => {
    if (stale) onChange({ person: '' });
  }, [stale, onChange]);
  const active = filter.person !== '' || filter.area !== '';
  return (
    <div role="group" aria-label="Filtra gli eventi" className="flex flex-wrap items-center gap-2">
      <MenuButton
        label={chosenName ? `Per persona: ${chosenName}` : 'Per persona'}
        align="left"
        triggerClassName={TRIGGER}
        menuClassName="max-h-72 w-64 overflow-y-auto"
        heading={people.failed ? 'Non riesco a leggere le persone dello studio.' : !people.loading && people.members.length === 0 ? 'Nessuna persona nello studio.' : undefined}
        items={[
          { label: 'Tutte le persone', checked: filter.person === '', onSelect: () => onChange({ person: '' }) },
          ...people.members.map((member) => ({ label: memberLabel(member) ?? member.name, checked: filter.person === member.id, onSelect: () => onChange({ person: member.id }) })),
        ]}
      >
        <Users size={16} aria-hidden /> {chosenName || 'Per persona'}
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
      {active && (
        <p className="basis-full text-xs text-slate-600 dark:text-slate-400">
          {tasksStay
            ? 'Il filtro vale solo per gli eventi: nel Planner restano tutti i compiti.'
            : 'Con un filtro si vedono solo gli eventi: i compiti non hanno persona né area.'}
        </p>
      )}
    </div>
  );
}
