import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { workService } from '../../../services/workService';
import { WORK_AREAS, type WorkArea, type WorkEvent } from '../../../types/work';
import { useTaskSection } from '../planner/taskSection';
import { useWorkRead } from './WorkRegisterRead';
import { workStore } from './workStore';

/** The Agenda's two filters, in the address (`?persona=` a member's id, `?area=`), so a link or a reload keeps them. */
export interface AgendaFilter {
  /** A member's id. */
  person: string;
  area: WorkArea | '';
}

/** Reads the filters from the address; an area that is not one of the four is ignored. */
export function useAgendaFilter(): AgendaFilter & { set: (next: Partial<AgendaFilter>) => void } {
  const [params, setParams] = useSearchParams();
  const person = params.get('persona') ?? '';
  const wanted = params.get('area') ?? '';
  const area = (WORK_AREAS as readonly string[]).includes(wanted) ? (wanted as WorkArea) : '';
  const set = (next: Partial<AgendaFilter>) => {
    const merged = { person, area, ...next };
    const out = new URLSearchParams(params);
    if (merged.person) out.set('persona', merged.person); else out.delete('persona');
    if (merged.area) out.set('area', merged.area); else out.delete('area');
    setParams(out, { replace: true });
  };
  return { person, area, set };
}

/**
 * Work's events as the Agenda's views draw them, from one place. `enabled` is Work being there (the desktop app) and the
 * page being Work's: online nothing is read, and the Agenda is the tasks alone. The events are the week's answer
 * (`GET /views/week`: what is overdue or undated, the hearings and terms of the server's windows); the open events
 * give `linkedTaskIds`, the tasks the core made from an event (`Task.workEventId`, not on `/api/tasks`): an event shows
 * them as its own count, so the task lists leave them out — a deadline and the task made from it are one thing on the
 * page, not two. A filter keeps the events of a person or of an area.
 */
export function useWorkAgenda(filter: AgendaFilter) {
  // Only reads the gate: `OpusPage` (Work's page) is what asks the server for it.
  const gate = workStore((s) => s.gate);
  // Work's Agenda only: Learn's and the Forum's planners are the tasks alone, whatever the gate says.
  const section = useTaskSection();
  const enabled = gate.state === 'present' && section === 'work';
  const week = useWorkRead(() => (enabled ? workService.weekView() : Promise.resolve(null)), `agenda-week:${enabled}`);
  const open = useWorkRead(() => (enabled ? workService.listEvents() : Promise.resolve(null)), `agenda-open:${enabled}`);
  const inArea = useWorkRead(
    () => (enabled && filter.area ? workService.areaView(filter.area) : Promise.resolve(null)),
    `agenda-area:${enabled}:${filter.area}`,
  );
  const areaCodes = useMemo(() => (inArea.data ? new Set(inArea.data.events.map((event) => event.code)) : null), [inArea.data]);
  const keep = (event: WorkEvent) => (!filter.person || answering(event)?.id === filter.person) && (!filter.area || (areaCodes?.has(event.code) ?? false));
  const events = useMemo(
    () => (week.data?.events ?? []).filter(keep),
    // `keep` reads the filter and the area's codes, both listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [week.data, filter.person, filter.area, areaCodes],
  );
  const linkedTaskIds = useMemo(() => linkedTaskIdsOf(open.data, week.data?.events ?? []), [open.data, week.data]);
  const filtering = filter.person !== '' || filter.area !== '';
  return {
    enabled,
    today: week.data?.today ?? null,
    window: week.data ? { hearingDays: week.data.hearingDays, otherDays: week.data.otherDays } : null,
    events,
    linkedTaskIds,
    filtering,
    failed: enabled && (week.failed || open.failed || inArea.failed),
    loading: enabled && (week.loading || (filter.area !== '' && inArea.loading)),
    reload: () => {
      week.retry();
      open.retry();
      inArea.retry();
    },
  };
}

/**
 * The tasks that are an event's own, by id: the ones the core made from an open event, and the task that IS the event (the
 * impegno's). A list of tasks leaves them out — the event is what the page shows.
 */
export function linkedTaskIdsOf(open: readonly WorkEvent[] | null, week: readonly WorkEvent[]): Set<string> {
  const ids = new Set<string>();
  for (const event of open ?? []) if (event.open) for (const task of event.openTasks) ids.add(task.id);
  for (const event of week) for (const task of event.openTasks) ids.add(task.id);
  for (const event of [...(open ?? []), ...week]) if (event.impegno) ids.add(event.impegno.id);
  return ids;
}

/** Who answers for an event: its own responsible, or else the practice's. */
export const answering = (event: Pick<WorkEvent, 'responsible' | 'answeringMember'>) => event.answeringMember ?? event.responsible;

/**
 * The tasks an Agenda view lists: those the core made from an event (and their subtasks) are the event's, not listed twice,
 * and so is the task that IS an event (a hearing, a term, a check entered as an impegno).
 */
export function withoutLinked<T extends { id: string; parentId: string | null; isEventTask?: boolean }>(tasks: T[], linked: ReadonlySet<string>): T[] {
  return tasks.filter((task) => task.isEventTask !== true && !linked.has(task.id) && !(task.parentId !== null && linked.has(task.parentId)));
}
