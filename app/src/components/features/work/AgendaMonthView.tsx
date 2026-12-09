import { useMemo, useState } from 'react';
import { workService } from '../../../services/workService';
import { WorkAgendaMonth } from './WorkAgendaMonth';
import { WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { useWorkLoad } from './WorkAgendaRead';
import { AgendaFilters } from './AgendaFilters';
import { useAgendaFilter, answering } from './useWorkAgenda';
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
  // One object per read and person: the month shown below compares it by identity.
  const read = useMemo(
    () => (current.data && filter.person
      ? { ...current.data, days: current.data.days.map((day) => ({ ...day, events: day.events.filter((event) => answering(event)?.id === filter.person) })) }
      : current.data),
    [current.data, filter.person],
  );
  // The month shown stays while the next is read (Luca 4 Dec 2026: the grid used to vanish and come back); it moves on
  // when the new one has arrived, and `direction` says which way it went.
  const [shown, setShown] = useState({ view: read, direction: 1 });
  if (read && read !== shown.view) {
    setShown({ view: read, direction: shown.view && read.first !== shown.view.first ? (read.first > shown.view.first ? 1 : -1) : shown.direction });
  }
  const view = shown.view;
  return (
    <div className="grid gap-4 pb-8">
      <WorkHeading title="Mese" same />
      <AgendaFilters filter={filter} onChange={filter.set} />
      {current.failed && <WorkReadError onRetry={current.reload} />}
      {current.loading && !view && <WorkLoading />}
      {view && <WorkAgendaMonth view={view} onMonth={setMonth} direction={shown.direction} />}
    </div>
  );
}
