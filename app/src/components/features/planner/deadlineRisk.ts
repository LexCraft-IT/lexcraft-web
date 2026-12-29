import type { Task } from '../../../types/tasks';
import { countdown, daysBetween, PRIORITY_LABEL, shortDay } from './taskDates';

/**
 * «Da guardare ora» (pattern Veyra Health, reimplemented from scratch: an overview ordered by
 * risk, the most dangerous case first, the assistant already flagging what is at risk — no
 * Veyra code or layout copied). Pure, over the fields a task really has (`dueDate`,
 * `plannedDate`, `priority`, `completedAt`): the client has NO peremptory/ordinary flag for a
 * term, so none is invented — if core ever exposes one it belongs in `bandOf`, before the
 * day count. The band is an ordering key only: it is never rendered, and nothing here is a
 * judgement score. What the reader sees is facts in words: dates, days left, the plan.
 */

export interface RiskReading {
  /** Why this task is flagged, in words, most serious first. Never a number of merit. */
  reasons: string[];
  /** Days to the deadline the user wrote; negative when it is past, null without one. */
  daysLeft: number | null;
}

type RiskTask = Pick<Task, 'id' | 'dueDate' | 'dueTime' | 'plannedDate' | 'priority' | 'completedAt' | 'deletedAt' | 'position'>;

/** How far ahead a deadline with no plan, or an urgent one, is worth flagging. */
const WATCH_DAYS = 7;
/** «Imminente»: the same three days `countdown` already calls «soon». */
const SOON_DAYS = 3;

/**
 * The ordering band, lower first: already past the deadline, expiring today, planned after
 * its own deadline, expiring within three days, urgent or unplanned within the week, planned
 * day gone by with no deadline near. Null: nothing to flag.
 */
function bandOf(task: RiskTask, today: string): number | null {
  if (task.completedAt !== null || task.deletedAt !== null) return null;
  const left = task.dueDate === null ? null : daysBetween(today, task.dueDate);
  if (left !== null && left < 0) return 0;
  if (left === 0) return 1;
  if (task.dueDate !== null && task.plannedDate !== null && task.plannedDate > task.dueDate) return 2;
  if (left !== null && left <= SOON_DAYS) return 3;
  if (left !== null && left <= WATCH_DAYS && (task.priority <= 2 || task.plannedDate === null)) return 4;
  if (task.plannedDate !== null && task.plannedDate < today) return 5;
  return null;
}

/** The facts behind a flag, in words; null when the task is not at risk today. */
export function riskReading(task: RiskTask, today: string): RiskReading | null {
  if (bandOf(task, today) === null) return null;
  const reasons: string[] = [];
  const left = task.dueDate === null ? null : daysBetween(today, task.dueDate);
  if (task.dueDate !== null) {
    const at = task.dueTime ? ` alle ${task.dueTime}` : '';
    reasons.push(`Termine ${shortDay(task.dueDate, today).toLowerCase()}${at}: ${countdown(task.dueDate, today).text}`);
  }
  if (task.dueDate !== null && task.plannedDate !== null && task.plannedDate > task.dueDate) {
    reasons.push(`pianificato ${shortDay(task.plannedDate, today).toLowerCase()}, dopo il termine`);
  } else if (task.dueDate !== null && task.plannedDate === null && left !== null && left >= 0 && left <= WATCH_DAYS) {
    reasons.push('nessun giorno pianificato');
  }
  if (task.plannedDate !== null && task.plannedDate < today && (left === null || left > SOON_DAYS)) {
    const late = daysBetween(task.plannedDate, today);
    reasons.push(`giorno pianificato passato da ${late} ${late === 1 ? 'giorno' : 'giorni'}`);
  }
  if (task.priority <= 2) reasons.push(`priorità ${PRIORITY_LABEL[task.priority].toLowerCase()}`);
  return { reasons, daysLeft: left };
}

const keyOf = (task: RiskTask, today: string): [number, number, number, number] => {
  const band = bandOf(task, today);
  const left = task.dueDate === null ? Number.POSITIVE_INFINITY : daysBetween(today, task.dueDate);
  return [band ?? 99, left, task.priority, task.position];
};

/**
 * A list ordered by deadline risk, not by date: the band first, then the days left,
 * then the priority the user set; the server's order breaks every remaining tie (stable).
 * Tasks with nothing to flag keep their place after the flagged ones.
 */
export function sortByRisk<T extends RiskTask>(tasks: readonly T[], today: string): T[] {
  return tasks
    .map((task, index) => ({ task, index, key: keyOf(task, today) }))
    .sort((a, b) => {
      for (let i = 0; i < a.key.length; i++) if (a.key[i] !== b.key[i]) return a.key[i] - b.key[i];
      return a.index - b.index;
    })
    .map(({ task }) => task);
}

/** The flagged tasks, most at risk first, capped so the band stays a glance, not a second list. */
export function watchNow<T extends RiskTask>(tasks: readonly T[], today: string, limit = 5): { task: T; reading: RiskReading }[] {
  return sortByRisk(tasks, today)
    .flatMap((task) => {
      const reading = riskReading(task, today);
      return reading ? [{ task, reading }] : [];
    })
    .slice(0, limit);
}
