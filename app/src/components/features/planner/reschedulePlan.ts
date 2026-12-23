import { addDaysToIsoDate } from '../../../utils/dateUtils';
import type { Task } from '../../../types/tasks';
import { daysBetween } from './taskDates';

/**
 * The week planner's move model (pattern Talmo, reimplemented from scratch: a weekly drag
 * planner whose followers move together, with an undo toast — Talmo is a paid template, no
 * code or layout copied). Pure: given the flat list a view already holds, moving a task to
 * another day moves its planned day only — never the deadline the user wrote — and every
 * open subtask below it that has a planned day follows by the same number of days, keeping
 * the shape of the work. A subtask with no planned day stays undated: the move invents no
 * date for it. Completed or deleted tasks never move.
 */

export interface PlannedMove {
  id: string;
  /** The planned day before the move; null when the task was shown by its deadline alone. */
  from: string | null;
  to: string;
}

export interface ReschedulePlan {
  moves: PlannedMove[];
  /** Days the root moved, signed; the followers move by the same. */
  delta: number;
  /** How many subtasks follow the root (the words for the toast and the card). */
  followers: number;
}

type PlannerTask = Pick<Task, 'id' | 'parentId' | 'plannedDate' | 'dueDate' | 'completedAt' | 'deletedAt'>;

const open = (task: PlannerTask) => task.completedAt === null && task.deletedAt === null;

/** Every open descendant of `rootId` in the list, cycle-safe (the data is read as untrusted). */
export function followersOf<T extends PlannerTask>(tasks: readonly T[], rootId: string): T[] {
  const children = new Map<string, T[]>();
  for (const task of tasks) {
    if (!task.parentId || !open(task)) continue;
    const list = children.get(task.parentId) ?? [];
    list.push(task);
    children.set(task.parentId, list);
  }
  const found: T[] = [];
  const seen = new Set([rootId]);
  const walk = (id: string) => {
    for (const child of children.get(id) ?? []) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      found.push(child);
      walk(child.id);
    }
  };
  walk(rootId);
  return found;
}

/**
 * The plan for dropping `taskId` on `targetDay`, or null when there is nothing to do (the
 * task is not in the list, is closed, or already sits on that day). The root's day is its
 * planned day, else the deadline it was shown under: dropping it writes a planned day and
 * leaves the deadline untouched.
 */
export function planReschedule<T extends PlannerTask>(tasks: readonly T[], taskId: string, targetDay: string): ReschedulePlan | null {
  const root = tasks.find((task) => task.id === taskId);
  if (!root || !open(root)) return null;
  const rootDay = root.plannedDate ?? root.dueDate;
  if (rootDay === null || rootDay === targetDay) return null;
  const delta = daysBetween(rootDay, targetDay);
  const moves: PlannedMove[] = [{ id: root.id, from: root.plannedDate, to: targetDay }];
  let followers = 0;
  for (const follower of followersOf(tasks, root.id)) {
    if (follower.plannedDate === null) continue;
    moves.push({ id: follower.id, from: follower.plannedDate, to: addDaysToIsoDate(follower.plannedDate, delta) });
    followers++;
  }
  return { moves, delta, followers };
}

/** The day a task sits under in the planner: its planned day, else its deadline (as `groupUpcoming`). */
export const plannerDayOf = (task: Pick<Task, 'plannedDate' | 'dueDate'>): string | null => task.plannedDate ?? task.dueDate;
