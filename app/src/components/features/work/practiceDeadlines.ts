import { useMemo } from 'react';
import { workService } from '../../../services/workService';
import { addDaysToIsoDate } from '../../../utils/dateUtils';
import type { WorkEvent, WorkPractice, WorkProceeding, WorkRangeTask, WorkRule } from '../../../types/work';
import { useWorkRead } from './WorkRegisterRead';
import { readPracticesShared, readRulesShared } from './workStore';
import { TERM_NEAR_DAYS, termOf } from './term';

/** What a practice is waiting for first: a hearing, a term or a check; with none of them, a dated task. */
export interface PracticeDue {
  day: string;
  time: string | null;
  title: string;
  kind: WorkEvent['type'] | 'task';
  /** The norm of the rule that computed the term («art. 171-ter, n. 1, c.p.c.»), when a rule did. */
  reference: string | null;
}

/** The practice's tasks whose day is past, beside what its row waits for: how many, and the day of the oldest. */
export interface OverdueTasks {
  count: number;
  day: string;
}

/**
 * A practice's open events with no date at all («Senza data», T199): the firm's register has them and the app raises an alert
 * until they are dated. They are no term to count to, so they never stand in `due` beside a dated one: the row says them apart.
 */
export interface UndatedEvents {
  count: number;
  /** The first of them, for the row of a practice that waits for nothing else. */
  code: string;
  title: string;
}

/** A practice as the list by deadline draws it (R8). */
export interface PracticeDeadline {
  practice: WorkPractice;
  /** Its open proceeding (the first), else its first: where the row's matter, court and R.G. come from. */
  proceeding: WorkProceeding | null;
  /** Its earliest open dated event, a past one included (an expired term is the first thing to see); with no event, its earliest dated task. */
  due: PracticeDue | null;
  /** Its expired tasks that the row's own term does not say: the row shows them as one more red sign. */
  overdueTasks: OverdueTasks | null;
  /** Its open events with no date: an alert of their own, whatever the row's term is (null for a closed practice). */
  undated: UndatedEvents | null;
}

export type DeadlineFilter = 'all' | 'overdue' | 'week' | 'none';

/**
 * The earliest thing each practice waits for. Unlike `nextByPractice` (the earliest event *not past*, for «Prossimo
 * evento»), a past open event counts: the list is ordered by it. **Hearings, terms and checks come first**: they are
 * what expires. A plain task speaks only for a practice with no open dated event (an out-of-court matter with a draft
 * to send), **on its deadline, else on its planned day**: the planner tells the two apart (`splitToday`: «Termini
 * scaduti» is a deadline past, «In ritardo» a planned day past), and what a practice waits for is the deadline — a task
 * planned yesterday and due in a month has expired nothing, one due yesterday has. A task the core made from an event,
 * and the task that IS an event, are that event's and never count. Closed events never count, and neither do events with no
 * date: no day to wait for, so they are said apart (`undatedByPractice`), as an alert beside whatever the row waits for.
 */
export function dueByPractice(events: readonly WorkEvent[], tasks: readonly WorkRangeTask[], rules: readonly WorkRule[]): Map<string, PracticeDue> {
  const reference = new Map(rules.map((rule) => [rule.code, rule.reference]));
  const due = new Map<string, PracticeDue>();
  const offer = (practice: string, candidate: PracticeDue) => {
    const best = due.get(practice);
    if (!best || candidate.day < best.day) due.set(practice, candidate);
  };
  for (const event of events) {
    if (!event.open || event.effectiveDate === null) continue;
    const computed = event.rule !== null && event.manualOverride === null;
    offer(event.practice, { day: event.effectiveDate, time: event.time, title: event.title, kind: event.type, reference: computed ? (reference.get(event.rule as string) ?? null) : null });
  }
  const withEvent = new Set(due.keys());
  for (const task of tasks) {
    const day = taskDay(task);
    if (task.practice === null || day === null || withEvent.has(task.practice) || !isOwnTask(task)) continue;
    offer(task.practice, { day, time: task.due_date !== null ? task.due_time : task.planned_time, title: task.title, kind: 'task', reference: null });
  }
  return due;
}

/** Per practice, its open events that have no date (neither written nor computed): how many, and the first. Closed events never count. */
export function undatedByPractice(events: readonly WorkEvent[]): Map<string, UndatedEvents> {
  const found = new Map<string, UndatedEvents>();
  for (const event of events) {
    if (!event.open || event.effectiveDate !== null) continue;
    const own = found.get(event.practice);
    found.set(event.practice, own ? { ...own, count: own.count + 1 } : { count: 1, code: event.code, title: event.title });
  }
  return found;
}

/** The day a plain task counts on: its deadline, else its planned day (the core's own `day` as the last word). */
const taskDay = (task: WorkRangeTask): string | null => task.due_date ?? task.planned_date ?? task.day;
/** A plain open task: not the task that IS an event, nor one an event made (those are the event's). */
const isOwnTask = (task: WorkRangeTask): boolean => !task.is_event_task && task.work_event_id === null && task.completed_at === null && task.deleted_at === null;

/**
 * Per practice, its expired tasks that its row does not already say (G-815, Guglielmo on 14 Dec 2026: the row stays on
 * its next hearing or term, and «niente di scaduto resta nascosto fuori dall'Agenda»): a practice that waits for an
 * event keeps that event on its row, and a task whose day is past is one more red sign beside it. Where the row's own
 * term IS a task (a practice with no event) and it is past, the row is red already: that one task is not counted twice.
 */
export function overdueTasksByPractice(tasks: readonly WorkRangeTask[], today: string, due: ReadonlyMap<string, PracticeDue>): Map<string, OverdueTasks> {
  const found = new Map<string, OverdueTasks>();
  if (!today) return found;
  // Each practice's expired days, one per task.
  const days = new Map<string, string[]>();
  for (const task of tasks) {
    const day = taskDay(task);
    if (task.practice === null || day === null || day >= today || !isOwnTask(task)) continue;
    days.set(task.practice, [...(days.get(task.practice) ?? []), day]);
  }
  for (const [practice, expired] of days) {
    const own = due.get(practice);
    // The row's own term is one of them: that one leaves, count and day, so the sign's day is of a task not yet said.
    if (own?.kind === 'task' && own.day < today) {
      const at = expired.indexOf(own.day);
      if (at >= 0) expired.splice(at, 1);
    }
    if (expired.length > 0) found.set(practice, { count: expired.length, day: expired.reduce((oldest, day) => (day < oldest ? day : oldest)) });
  }
  return found;
}

/** A practice's proceeding for its row: the first open one, else the first. */
export function proceedingOf(practice: string, proceedings: readonly WorkProceeding[]): WorkProceeding | null {
  const own = proceedings.filter((proceeding) => proceeding.practice === practice && proceeding.deletedAt === null);
  return own.find((proceeding) => proceeding.status === 'open') ?? own[0] ?? null;
}

/** «annullamento del diniego · TAR Toscana, sez. II · R.G. 987/2026»: what is known, in that order; the type stands for a court that is not there (an out-of-court matter). */
export function proceedingLine(proceeding: WorkProceeding | null): string[] {
  if (!proceeding) return [];
  const section = proceeding.section?.trim();
  const court = proceeding.court?.trim();
  const where = court ? (section ? `${court}, ${/^sez/i.test(section) ? section : `sez. ${section}`}` : court) : proceeding.type?.trim();
  const docket = proceeding.docketNumber?.trim();
  return [proceeding.subject?.trim().replace(/\.$/, ''), where, docket ? `R.G. ${docket}` : null].filter((part): part is string => Boolean(part));
}

/**
 * A practice to be pointed out first: its term is past, or it has an open event with no date (T199). A closed practice
 * waits for nothing. The list by deadline puts these before the others, as alerts (`sortByDue`).
 */
export function needsAttention(entry: PracticeDeadline | undefined, today: string): boolean {
  if (!entry || entry.practice.status === 'closed') return false;
  return entry.undated !== null || (termOf(entry.due?.day, today).daysLeft ?? 0) < 0;
}

/**
 * Whether a practice passes a filter of the list: «Scadute» (its term is past, it has an expired task, or an open event
 * with no date: the row says which), «Questa settimana» (its term is today or in the seven days after), «Senza eventi» (it
 * waits for nothing: no term, no expired task, no event without a date).
 */
export function passesFilter(entry: PracticeDeadline | undefined, filter: DeadlineFilter, today: string): boolean {
  if (filter === 'all') return true;
  // A closed practice waits for nothing and misses nothing: it is only in «Tutte».
  if (entry?.practice.status === 'closed') return false;
  const left = termOf(entry?.due?.day, today).daysLeft;
  const expiredTasks = entry?.overdueTasks?.count ?? 0;
  const undated = entry?.undated ?? null;
  if (filter === 'none') return left === null && expiredTasks === 0 && undated === null;
  if (filter === 'overdue') return (left !== null && left < 0) || expiredTasks > 0 || undated !== null;
  return left !== null && left >= 0 && left <= TERM_NEAR_DAYS;
}

/**
 * How far back and ahead the dated tasks are asked: the core's interval is at most a year. The core places a task in the
 * interval by its own day (planned, else due): a task due in these days but planned outside them is not answered.
 */
const TASK_DAYS = 180;

/**
 * Dossier id → what the list by deadline says of its practice (R8), where Work is (`present`); elsewhere nothing is
 * asked. Five reads: the practices (shared), the open events, the dated tasks of the year around today, the proceedings
 * and the rules (for a computed term's norm). The first three decide what a practice waits for: `ready` is false until
 * all three are read — a row then says nothing of a term rather than «nessun termine» — and `failed` says one of them
 * could not be read. The proceedings and the rules are a row's detail: one that fails leaves the row without it.
 */
export function usePracticeDeadlines(present: boolean, today: string) {
  const practices = useWorkRead(async () => (present ? readPracticesShared() : []), `deadlines-practices:${present}`);
  const events = useWorkRead(async () => (present ? workService.listEvents() : []), `deadlines-events:${present}`);
  const proceedings = useWorkRead(async () => (present ? workService.listProceedings() : []), `deadlines-proceedings:${present}`);
  const rules = useWorkRead(async () => (present ? readRulesShared() : []), `deadlines-rules:${present}`);
  const ranged = present && today !== '';
  const tasks = useWorkRead(
    async () => (ranged ? (await workService.impegni({ from: addDaysToIsoDate(today, -TASK_DAYS), to: addDaysToIsoDate(today, TASK_DAYS) })).tasks : []),
    `deadlines-tasks:${ranged}:${today}`,
  );
  const byDossier = useMemo(() => {
    const due = dueByPractice(events.data ?? [], tasks.data ?? [], rules.data ?? []);
    const overdue = overdueTasksByPractice(tasks.data ?? [], today, due);
    const undated = undatedByPractice(events.data ?? []);
    const map = new Map<string, PracticeDeadline>();
    for (const practice of practices.data ?? []) {
      map.set(practice.dossierId, {
        practice,
        proceeding: proceedingOf(practice.code, proceedings.data ?? []),
        due: due.get(practice.code) ?? null,
        // A closed practice waits for nothing and misses nothing.
        overdueTasks: practice.status === 'closed' ? null : (overdue.get(practice.code) ?? null),
        undated: practice.status === 'closed' ? null : (undated.get(practice.code) ?? null),
      });
    }
    return map;
  }, [practices.data, events.data, proceedings.data, rules.data, tasks.data, today]);
  const retry = () => {
    practices.retry();
    events.retry();
    proceedings.retry();
    rules.retry();
    tasks.retry();
  };
  return {
    byDossier,
    ready: present && practices.data !== null && events.data !== null && tasks.data !== null,
    failed: present && (practices.failed || events.failed || tasks.failed),
    retry,
  };
}
