import { useMemo } from 'react';
import { workService } from '../../../services/workService';
import { addDaysToIsoDate } from '../../../utils/dateUtils';
import type { WorkEvent, WorkPractice, WorkProceeding, WorkRangeTask, WorkRule } from '../../../types/work';
import { useWorkRead } from './WorkRegisterRead';
import { readPracticesShared } from './workStore';
import { TERM_NEAR_DAYS, termOf } from './term';

/** What a practice is waiting for first: a hearing, a term, a check or a dated task. */
export interface PracticeDue {
  day: string;
  time: string | null;
  title: string;
  kind: WorkEvent['type'] | 'task';
  /** The norm of the rule that computed the term («art. 171-ter, n. 1, c.p.c.»), when a rule did. */
  reference: string | null;
}

/** A practice as the list by deadline draws it (R8). */
export interface PracticeDeadline {
  practice: WorkPractice;
  /** Its open proceeding (the first), else its first: where the row's matter, court and R.G. come from. */
  proceeding: WorkProceeding | null;
  /** Its earliest open dated event or task, a past one included: an expired term is the first thing to see. */
  due: PracticeDue | null;
}

export type DeadlineFilter = 'all' | 'overdue' | 'week' | 'none';

/**
 * The earliest thing each practice waits for. Unlike `nextByPractice` (the earliest event *not past*, for «Prossimo
 * evento»), a past open event counts: the list is ordered by it. A task the core made from an event, and the task that
 * IS an event, are that event's and are left out; a task counts on its planned day, else its deadline, as the core says
 * (`day`). Closed events and undated ones never count.
 */
export function dueByPractice(events: readonly WorkEvent[], tasks: readonly WorkRangeTask[], rules: readonly WorkRule[]): Map<string, PracticeDue> {
  const reference = new Map(rules.map((rule) => [rule.code, rule.reference]));
  const due = new Map<string, PracticeDue>();
  const offer = (practice: string, candidate: PracticeDue) => {
    const best = due.get(practice);
    // On the same day an event comes before a task: the hearing is what the day is about.
    if (!best || candidate.day < best.day || (candidate.day === best.day && best.kind === 'task' && candidate.kind !== 'task')) due.set(practice, candidate);
  };
  for (const event of events) {
    if (!event.open || event.effectiveDate === null) continue;
    const computed = event.rule !== null && event.manualOverride === null;
    offer(event.practice, { day: event.effectiveDate, time: event.time, title: event.title, kind: event.type, reference: computed ? (reference.get(event.rule as string) ?? null) : null });
  }
  for (const task of tasks) {
    if (task.practice === null || task.day === null || task.is_event_task || task.work_event_id !== null || task.completed_at !== null || task.deleted_at !== null) continue;
    offer(task.practice, { day: task.day, time: task.planned_date === task.day ? task.planned_time : task.due_time, title: task.title, kind: 'task', reference: null });
  }
  return due;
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

/** Whether a practice passes a filter of the list: «Scadute», «Questa settimana» (today and the seven days after), «Senza eventi». */
export function passesFilter(entry: PracticeDeadline | undefined, filter: DeadlineFilter, today: string): boolean {
  if (filter === 'all') return true;
  // A closed practice waits for nothing and misses nothing: it is only in «Tutte».
  if (entry?.practice.status === 'closed') return false;
  const left = termOf(entry?.due?.day, today).daysLeft;
  if (filter === 'none') return left === null;
  if (left === null) return false;
  return filter === 'overdue' ? left < 0 : left >= 0 && left <= TERM_NEAR_DAYS;
}

/** How far back and ahead the dated tasks are asked: the core's interval is at most a year. */
const TASK_DAYS = 180;

/**
 * Dossier id → what the list by deadline says of its practice (R8), where Work is (`present`); elsewhere nothing is
 * asked. Five reads: the practices (shared), the open events, the proceedings, the rules (for a computed term's norm) and
 * the dated tasks of the year around today. `ready` is false until the events are read: a row then says nothing of a
 * term rather than «nessun termine». The proceedings, rules and tasks are a row's detail: one that fails leaves the row
 * without it, and `failed` says the list is not whole.
 */
export function usePracticeDeadlines(present: boolean, today: string) {
  const practices = useWorkRead(async () => (present ? readPracticesShared() : []), `deadlines-practices:${present}`);
  const events = useWorkRead(async () => (present ? workService.listEvents() : []), `deadlines-events:${present}`);
  const proceedings = useWorkRead(async () => (present ? workService.listProceedings() : []), `deadlines-proceedings:${present}`);
  const rules = useWorkRead(async () => (present ? workService.listRules() : []), `deadlines-rules:${present}`);
  const ranged = present && today !== '';
  const tasks = useWorkRead(
    async () => (ranged ? (await workService.impegni({ from: addDaysToIsoDate(today, -TASK_DAYS), to: addDaysToIsoDate(today, TASK_DAYS) })).tasks : []),
    `deadlines-tasks:${ranged}:${today}`,
  );
  const byDossier = useMemo(() => {
    const due = dueByPractice(events.data ?? [], tasks.data ?? [], rules.data ?? []);
    const map = new Map<string, PracticeDeadline>();
    for (const practice of practices.data ?? []) {
      map.set(practice.dossierId, { practice, proceeding: proceedingOf(practice.code, proceedings.data ?? []), due: due.get(practice.code) ?? null });
    }
    return map;
  }, [practices.data, events.data, proceedings.data, rules.data, tasks.data]);
  const retry = () => {
    practices.retry();
    events.retry();
    proceedings.retry();
    rules.retry();
    tasks.retry();
  };
  return {
    byDossier,
    ready: present && practices.data !== null && events.data !== null,
    failed: present && (practices.failed || events.failed),
    retry,
  };
}
