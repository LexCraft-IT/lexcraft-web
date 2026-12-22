import { describe, expect, it } from 'vitest';
import * as fx from './__fixtures__';
import { impegniRange } from './__fixtures__/impegni';
import { dueByPractice, needsAttention, overdueTasksByPractice, passesFilter, proceedingLine, proceedingOf, undatedByPractice, type PracticeDeadline } from './practiceDeadlines';

const task = impegniRange.tasks[0];

describe('dueByPractice — what each practice waits for first (R8)', () => {
  it('is the earliest open event with a date, a past one included; closed and undated events never count', () => {
    const due = dueByPractice([fx.eventHearing, fx.eventCheck, fx.eventOverdue, fx.eventNoDate, fx.eventFiled], [], []);
    expect(due.get('P-001')).toEqual({ day: '2027-03-05', time: null, title: 'Pagamento del contributo unificato', kind: 'deadline', reference: null });
    expect(dueByPractice([fx.eventFiled, fx.eventHeld, fx.eventNoDate], [], []).has('P-001')).toBe(false);
  });

  it('names the norm of the rule that computed a term, and none once the date is written over it', () => {
    expect(dueByPractice([fx.eventComputed], [], fx.rules).get('P-001')?.reference).toBe('Esempio normativo');
    expect(dueByPractice([fx.eventOverride], [], fx.rules).get('P-001')?.reference).toBeNull();
    // The rules not read: the term is there, with no norm.
    expect(dueByPractice([fx.eventComputed], [], []).get('P-001')).toMatchObject({ day: '2027-04-17', reference: null });
  });

  it('hearings, terms and checks come first: a task, even a nearer one, speaks only for a practice with no open dated event', () => {
    // The task is planned on the 12th, the hearing is on the 18th: the hearing is what the practice waits for.
    expect(dueByPractice([fx.eventHearing], [task], []).get('P-001')).toMatchObject({ day: '2027-03-18', kind: 'hearing', time: '09:30' });
    expect(dueByPractice([], [task], []).get('P-001')).toEqual({ day: '2027-03-12', time: null, title: 'Preparare la bozza della memoria', kind: 'task', reference: null });
    // A task counts on its deadline, not on the day it is planned: planned yesterday and due in a month has expired
    // nothing; due yesterday and planned in five days has.
    const plannedPast = { ...task, day: '2027-03-09', planned_date: '2027-03-09', planned_time: '10:00', due_date: '2027-04-09', due_time: '18:00' };
    expect(dueByPractice([], [plannedPast], []).get('P-001')).toMatchObject({ day: '2027-04-09', time: '18:00' });
    const duePast = { ...task, day: '2027-03-15', planned_date: '2027-03-15', due_date: '2027-03-09' };
    expect(dueByPractice([], [duePast], []).get('P-001')).toMatchObject({ day: '2027-03-09', time: null });
    // A closed or undated event is no event to wait for: the task speaks.
    expect(dueByPractice([fx.eventFiled, fx.eventNoDate], [task], []).get('P-001')?.kind).toBe('task');
  });

  it('of the tasks, the earliest; never the task that is an event, one an event made, one of no practice or with no day', () => {
    const later = { ...task, id: 't-later', title: 'Dopo', day: '2027-03-20', planned_date: '2027-03-20' };
    expect(dueByPractice([], [later, task], []).get('P-001')?.title).toBe('Preparare la bozza della memoria');
    const own = { ...task, is_event_task: true };
    const made = { ...task, work_event_id: 'evt-0001' };
    const loose = { ...task, practice: null };
    const undated = { ...task, day: null, planned_date: null, due_date: null };
    const done = { ...task, completed_at: '2027-03-09T10:00:00.000Z' };
    expect(dueByPractice([], [own, made, loose, undated, done], []).has('P-001')).toBe(false);
  });
});

describe('undatedByPractice — an open event with no date is an alert of its own (T199)', () => {
  it('counts the open events with no date, per practice, and names the first; closed ones and dated ones never count', () => {
    const second = { ...fx.eventNoDate, code: 'E-0030', title: 'Altro termine da fissare' };
    const elsewhere = { ...fx.eventNoDate, code: 'E-0031', practice: 'P-002' };
    const found = undatedByPractice([fx.eventHearing, fx.eventNoDate, second, elsewhere, { ...fx.eventNoDate, code: 'E-0032', open: false, status: 'not_due' as const }]);
    expect(found.get('P-001')).toEqual({ count: 2, code: 'E-0008', title: 'Termine da fissare' });
    expect(found.get('P-002')).toEqual({ count: 1, code: 'E-0031', title: 'Termine da fissare' });
    expect(undatedByPractice([fx.eventHearing, fx.eventOverdue]).size).toBe(0);
  });

  it('never stands in the practice\'s term: the row keeps what it waits for, and the alert is beside it', () => {
    const due = dueByPractice([fx.eventNoDate, fx.eventHearing], [], []);
    expect(due.get('P-001')).toMatchObject({ day: '2027-03-18', kind: 'hearing' });
  });
});

describe('needsAttention — the practices the list points out first', () => {
  const entry = (day: string | null, undated: number, status: PracticeDeadline['practice']['status'] = 'active'): PracticeDeadline => ({
    practice: { ...fx.practiceActive, status },
    proceeding: null,
    due: day ? { day, time: null, title: 'Termine', kind: 'deadline', reference: null } : null,
    overdueTasks: null,
    undated: undated > 0 ? { count: undated, code: 'E-0008', title: 'Da fissare' } : null,
  });

  it('is a term already past, or an open event with no date, whatever else the practice waits for', () => {
    expect(needsAttention(entry('2027-03-09', 0), fx.TODAY)).toBe(true);
    expect(needsAttention(entry('2027-03-18', 1), fx.TODAY)).toBe(true);
    expect(needsAttention(entry(null, 2), fx.TODAY)).toBe(true);
    expect(needsAttention(entry(fx.TODAY, 0), fx.TODAY)).toBe(false);
    expect(needsAttention(entry(null, 0), fx.TODAY)).toBe(false);
    expect(needsAttention(undefined, fx.TODAY)).toBe(false);
    // A closed practice waits for nothing and misses nothing.
    expect(needsAttention(entry('2027-03-09', 1, 'closed'), fx.TODAY)).toBe(false);
  });
});

describe('overdueTasksByPractice — nothing expired stays out of sight', () => {
  const past = (id: string, day: string) => ({ ...task, id, day, planned_date: day, due_date: day });

  it('a practice that waits for an event keeps the event, and its expired tasks are counted beside it with the oldest day', () => {
    const tasks = [past('t1', '2027-03-08'), past('t2', '2027-03-01'), { ...task, id: 't3' }];
    const due = dueByPractice([fx.eventHearing], tasks, []);
    expect(due.get('P-001')?.kind).toBe('hearing');
    // The task planned on the 12th is not past (today is the 10th).
    expect(overdueTasksByPractice(tasks, fx.TODAY, due).get('P-001')).toEqual({ count: 2, day: '2027-03-01' });
  });

  it('a task counts on its deadline: planned yesterday and due in a month has expired nothing', () => {
    const plannedPast = { ...task, day: '2027-03-09', planned_date: '2027-03-09', due_date: '2027-04-09' };
    expect(overdueTasksByPractice([plannedPast], fx.TODAY, dueByPractice([fx.eventHearing], [plannedPast], [])).has('P-001')).toBe(false);
  });

  it('where the row\'s own term is the expired task, that one is not counted twice', () => {
    const one = [past('t1', '2027-03-08')];
    expect(overdueTasksByPractice(one, fx.TODAY, dueByPractice([], one, [])).has('P-001')).toBe(false);
    // The row says the task of the 1st; the sign is about the other, of the 8th: its day, not the row's again.
    const two = [past('t1', '2027-03-08'), past('t2', '2027-03-01')];
    expect(overdueTasksByPractice(two, fx.TODAY, dueByPractice([], two, [])).get('P-001')).toEqual({ count: 1, day: '2027-03-08' });
    // Two tasks on the row's own day: one is the row's, the other still counts.
    const twins = [past('t1', '2027-03-01'), past('t2', '2027-03-01'), past('t3', '2027-03-05')];
    expect(overdueTasksByPractice(twins, fx.TODAY, dueByPractice([], twins, [])).get('P-001')).toEqual({ count: 2, day: '2027-03-01' });
  });

  it('never the task that is an event, one an event made, a closed one, or one of no practice; nothing while today is not known', () => {
    const others = [{ ...past('a', '2027-03-01'), is_event_task: true }, { ...past('b', '2027-03-01'), work_event_id: 'evt-1' }, { ...past('c', '2027-03-01'), completed_at: '2027-03-02T10:00:00.000Z' }, { ...past('d', '2027-03-01'), practice: null }];
    expect(overdueTasksByPractice(others, fx.TODAY, new Map()).size).toBe(0);
    expect(overdueTasksByPractice([past('t1', '2027-03-01')], '', new Map()).size).toBe(0);
  });
});

describe('a practice\'s proceeding on its row', () => {
  it('is its open one, else its first; never another practice\'s or a trashed one', () => {
    const closedFirst = { ...fx.proceedingCivil, code: 'P-001-B', status: 'closed' as const };
    expect(proceedingOf('P-001', [closedFirst, fx.proceedingCivil, fx.proceedingClosed])?.code).toBe('P-001-A');
    expect(proceedingOf('P-002', fx.proceedingList)?.code).toBe('P-002-A');
    expect(proceedingOf('P-001', [{ ...fx.proceedingCivil, deletedAt: '2027-03-01T00:00:00.000Z' }])).toBeNull();
    expect(proceedingOf('P-009', fx.proceedingList)).toBeNull();
  });

  it('says the matter, the court with its section and the R.G., whatever is known', () => {
    expect(proceedingLine(fx.proceedingCivil)).toEqual(['Contratto di fornitura di esempio', 'Tribunale di Esempiopoli, Sezione II', 'R.G. 1234/2027']);
    expect(proceedingLine({ ...fx.proceedingCivil, section: 'XIII civile' })[1]).toBe('Tribunale di Esempiopoli, sez. XIII civile');
    // No court: the type stands for it (an out-of-court matter); nothing known, nothing said.
    expect(proceedingLine({ ...fx.proceedingCivil, subject: null, court: null, section: null, docketNumber: null, type: 'Stragiudiziale' })).toEqual(['Stragiudiziale']);
    expect(proceedingLine(null)).toEqual([]);
  });
});

describe('passesFilter — the filters of the list', () => {
  const entry = (day: string | null, status: PracticeDeadline['practice']['status'] = 'active', expiredTasks = 0): PracticeDeadline => ({
    practice: { ...fx.practiceActive, status },
    proceeding: null,
    due: day ? { day, time: null, title: 'Termine', kind: 'deadline', reference: null } : null,
    overdueTasks: expiredTasks > 0 ? { count: expiredTasks, day: '2027-03-01' } : null,
    undated: null,
  });
  const withUndated = (day: string | null): PracticeDeadline => ({ ...entry(day), undated: { count: 1, code: 'E-0008', title: 'Da fissare' } });

  it('«Scadute» keeps the past, «Questa settimana» today and the seven days after, «Senza eventi» who waits for nothing', () => {
    const rows: Array<[string | null, boolean, boolean, boolean]> = [
      ['2027-03-09', true, false, false],
      [fx.TODAY, false, true, false],
      ['2027-03-17', false, true, false],
      ['2027-03-18', false, false, false],
      [null, false, false, true],
    ];
    for (const [day, overdue, week, none] of rows) {
      expect([passesFilter(entry(day), 'overdue', fx.TODAY), passesFilter(entry(day), 'week', fx.TODAY), passesFilter(entry(day), 'none', fx.TODAY)]).toEqual([overdue, week, none]);
      expect(passesFilter(entry(day), 'all', fx.TODAY)).toBe(true);
    }
  });

  it('a practice with an expired task is in «Scadute», whatever its term; it is not one «Senza eventi»', () => {
    // Its hearing is in eight days: the row stays on the hearing, the filter still finds it.
    expect(passesFilter(entry('2027-03-18', 'active', 1), 'overdue', fx.TODAY)).toBe(true);
    expect(passesFilter(entry('2027-03-18', 'active', 1), 'week', fx.TODAY)).toBe(false);
    expect(passesFilter(entry('2027-03-12', 'active', 1), 'week', fx.TODAY)).toBe(true);
    expect(passesFilter(entry(null, 'active', 1), 'none', fx.TODAY)).toBe(false);
  });

  it('a practice with an open event with no date is in «Scadute», whatever its term, and is not one «Senza eventi»', () => {
    for (const day of [null, '2027-03-18', fx.TODAY]) {
      expect([passesFilter(withUndated(day), 'overdue', fx.TODAY), passesFilter(withUndated(day), 'none', fx.TODAY)]).toEqual([true, false]);
    }
    // «Questa settimana» is about the day of the term, which it has or has not.
    expect(passesFilter(withUndated(null), 'week', fx.TODAY)).toBe(false);
    expect(passesFilter(withUndated('2027-03-12'), 'week', fx.TODAY)).toBe(true);
  });

  it('a dossier with no practice waits for nothing; a closed practice is only in «Tutte»', () => {
    expect(passesFilter(undefined, 'none', fx.TODAY)).toBe(true);
    expect(passesFilter(entry('2027-03-09', 'closed'), 'overdue', fx.TODAY)).toBe(false);
    expect(passesFilter(entry(null, 'closed'), 'none', fx.TODAY)).toBe(false);
    expect(passesFilter(entry(null, 'closed'), 'all', fx.TODAY)).toBe(true);
  });
});
