import { useMemo, useState } from 'react';
import { plannerStore } from '../planner/plannerStore';
import { TaskSheetScope } from '../planner/TaskSheetScope';
import type { Optimistic } from '../planner/taskActions';
import { workService } from '../../../services/workService';
import { WorkAgendaMonth } from './WorkAgendaMonth';
import { WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { useWorkLoad } from './WorkAgendaRead';
import { AgendaFilters } from './AgendaFilters';
import { useAgendaFilter } from './useWorkAgenda';
import { WorkHeading } from './WorkHeading';

/**
 * `/work/mese`, the Agenda's month: the calendar of the events and of the open tasks planned (or due) on each day
 * (`GET /views/month`, the area asked of the server, the person kept here), a day chosen shows both under the grid, the
 * tasks as the other views show them (tick, sheet). Only for where Work is (`WorkRoute`). An event's own task is not
 * listed: the event is.
 */
export function AgendaMonthView() {
  const filter = useAgendaFilter();
  const [month, setMonth] = useState<string | undefined>(undefined);
  // A task written elsewhere (the entry, a tick, the sheet) bumps the planner's version: the month reads again.
  const version = plannerStore((s) => s.version);
  const current = useWorkLoad(() => workService.monthView({ month, area: filter.area || undefined }), `month:${month ?? ''}:${filter.area}:${version}`);
  // A tick hides its row while the write travels, as in the other views; the next read brings the truth.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const optimistic = useMemo<Optimistic>(() => {
    const set = (id: string, on: boolean) => setHidden((previous) => { const next = new Set(previous); if (on) next.add(id); else next.delete(id); return next; });
    return { hide: (id) => set(id, true), show: (id) => set(id, false), landed: () => undefined };
  }, []);
  // One object per read and person: the month shown below compares it by identity.
  const read = useMemo(
    () => (current.data
      ? {
          ...current.data,
          days: current.data.days.map((day) => ({
            ...day,
            events: filter.person ? day.events.filter((event) => event.responsible === filter.person) : day.events,
            tasks: day.tasks.filter((task) => !hidden.has(task.id) && (!filter.person || task.responsible === filter.person)),
          })),
        }
      : current.data),
    [current.data, filter.person, hidden],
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
      {view && (
        <TaskSheetScope tasks={view.days.flatMap((day) => day.tasks)} today={view.today} optimistic={optimistic}>
          <WorkAgendaMonth view={view} onMonth={setMonth} direction={shown.direction} optimistic={optimistic} />
        </TaskSheetScope>
      )}
    </div>
  );
}
