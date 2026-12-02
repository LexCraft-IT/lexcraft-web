import { useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import { buttonClassName } from '../../ui/buttonStyles';
import { MenuButton } from '../../ui/MenuButton';
import { cn } from '../../../lib/utils';
import { workService } from '../../../services/workService';
import { WORK_AREAS } from '../../../types/work';
import { AREA_LABEL, WORK_PATH } from './workLabels';
import { useWorkLoad } from './WorkAgendaRead';

const TRIGGER = cn(buttonClassName('secondary', 'lg'), 'gap-2');

/** «Per persona» and «Per area»: the way to a person's and an area's events (the persons are the register's list). */
export function WorkAgendaChooser() {
  const navigate = useNavigate();
  const persons = useWorkLoad(() => workService.list('persons'), 'persons');
  return (
    <nav aria-label="Eventi per persona o area" className="flex flex-wrap gap-2">
      <MenuButton
        label="Per persona"
        triggerClassName={TRIGGER}
        menuClassName="max-h-72 overflow-y-auto"
        heading={persons.failed ? 'Non riesco a leggere le persone.' : persons.data?.length === 0 ? 'Nessuna persona in elenco.' : undefined}
        items={(persons.data ?? []).map((item) => ({ label: item.value, onSelect: () => navigate(WORK_PATH.person(item.value)) }))}
      >
        <Users size={16} aria-hidden /> Per persona
      </MenuButton>
      <MenuButton
        label="Per area"
        triggerClassName={TRIGGER}
        items={WORK_AREAS.map((area) => ({ label: AREA_LABEL[area], onSelect: () => navigate(WORK_PATH.area(area)) }))}
      >
        Per area
      </MenuButton>
    </nav>
  );
}
