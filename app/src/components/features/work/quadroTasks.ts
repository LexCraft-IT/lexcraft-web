import { addDaysToIsoDate } from '../../../utils/dateUtils';
import type { Task } from '../../../types/tasks';
import type { WorkEvent } from '../../../types/work';
import { splitToday, UPCOMING_DAYS } from '../planner/taskDates';

/**
 * The plain tasks the Quadro draws beside the events: the ones the planner's two dated views answer (`view=today`, `view=upcoming`,
 * the Agenda's own lists), as «Oggi», «In ritardo» and the next seven days sort them. A task is on its planned day; a deadline
 * past puts it among the late ones whatever its planned day (`splitToday`, as the Agenda's «Oggi» does). Each task is in one
 * list only.
 */
export interface QuadroTasks {
  /** Planned or due today (no past deadline, not planned in the past). */
  onToday: Task[];
  /** A deadline past, or planned before today: with the day each is late on, the deadline's when it is that. */
  late: { task: Task; day: string }[];
  /** On a day of the six after today, by planned day, else by deadline: with that day. */
  coming: { task: Task; day: string }[];
}

/** Priority first (1 is the most urgent), then the order the server gave. */
const byPriority = (a: Task, b: Task) => a.priority - b.priority;

export function sortQuadroTasks(todayList: readonly Task[], upcomingList: readonly Task[], today: string): QuadroTasks {
  const split = splitToday([...todayList], today);
  const late = [
    ...split.missedDeadline.map((task) => ({ task, day: task.dueDate as string })),
    ...split.late.map((task) => ({ task, day: task.plannedDate as string })),
  ];
  const last = addDaysToIsoDate(today, UPCOMING_DAYS - 1);
  const inFuture = (day: string | null): day is string => day !== null && day > today && day <= last;
  const seen = new Set(todayList.map((task) => task.id));
  const coming: QuadroTasks['coming'] = [];
  for (const task of upcomingList) {
    if (seen.has(task.id)) continue;
    const day = inFuture(task.plannedDate) ? task.plannedDate : inFuture(task.dueDate) ? task.dueDate : null;
    if (day !== null) coming.push({ task, day });
  }
  return {
    onToday: [...split.today].sort(byPriority),
    late: late.sort((a, b) => a.day.localeCompare(b.day) || byPriority(a.task, b.task)),
    coming: coming.sort((a, b) => a.day.localeCompare(b.day) || (a.task.plannedTime ?? '').localeCompare(b.task.plannedTime ?? '') || byPriority(a.task, b.task)),
  };
}

/** One line of a list of the Quadro: an event or a task, on its day. */
export type QuadroItem = { kind: 'event'; day: string; time: string; event: WorkEvent } | { kind: 'task'; day: string; time: string; task: Task };

/** Events and tasks as one list by day, then hour; on one day the events come first, the tasks by priority. */
export function mergeQuadro(events: readonly WorkEvent[], tasks: readonly { task: Task; day: string }[]): QuadroItem[] {
  const items: QuadroItem[] = [
    ...events.map((event): QuadroItem => ({ kind: 'event', day: event.effectiveDate as string, time: event.time ?? '', event })),
    ...tasks.map(({ task, day }): QuadroItem => ({ kind: 'task', day, time: task.plannedDate === day ? task.plannedTime ?? '' : task.dueTime ?? '', task })),
  ];
  return items.sort((a, b) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time) || (a.kind === b.kind ? (a.kind === 'task' && b.kind === 'task' ? a.task.priority - b.task.priority : 0) : a.kind === 'event' ? -1 : 1));
}
