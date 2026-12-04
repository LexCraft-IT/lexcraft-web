import { useState } from 'react';
import { workService } from '../../../services/workService';
import { WorkAgendaMonth } from './WorkAgendaMonth';
import { WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { useWorkLoad } from './WorkAgendaRead';
import { AgendaFilters } from './AgendaFilters';
import { useAgendaFilter } from './useWorkAgenda';
import { WorkHeading } from './WorkHeading';

/**
 * `/work/mese`, the Agenda's month: the calendar of the events (`GET /views/month`, the area asked of the server, the
 * person kept here), a day chosen shows its events under the grid. Only for where Work is (`WorkRoute`). The tasks have
 * no month view on the server (`/api/tasks` has today, upcoming, inbox, dossier and trash): they are in «Scadenziario»
 * and «Settimana».
 */
export function AgendaMonthView() {
  const filter = useAgendaFilter();
  const [month, setMonth] = useState<string | undefined>(undefined);
  const current = useWorkLoad(() => workService.monthView({ month, area: filter.area || undefined }), `month:${month ?? ''}:${filter.area}`);
  const view = current.data && filter.person
    ? { ...current.data, days: current.data.days.map((day) => ({ ...day, events: day.events.filter((event) => event.responsible === filter.person) })) }
    : current.data;
  return (
    <div className="grid gap-4 pb-8">
      <WorkHeading title="Mese" same />
      <AgendaFilters filter={filter} onChange={filter.set} />
      {current.failed && <WorkReadError onRetry={current.reload} />}
      {current.loading && !current.data && <WorkLoading />}
      {view && <WorkAgendaMonth view={view} onMonth={setMonth} />}
    </div>
  );
}
