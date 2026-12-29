import { describe, expect, it } from 'vitest';
import type { Task } from '../../../types/tasks';
import { riskReading, sortByRisk, watchNow } from './deadlineRisk';

// Invented tasks only: no real dossier, client or term.
const TODAY = '2026-12-19';
let seq = 0;
const task = (over: Partial<Task>): Task => ({
  id: `t${++seq}`,
  title: `Compito inventato ${seq}`,
  description: null,
  priority: 4,
  labels: [],
  position: seq,
  parentId: null,
  dossierId: null,
  dossierItemId: null,
  plannedDate: null,
  plannedTime: null,
  dueDate: null,
  dueTime: null,
  recurrence: null,
  recurrenceFrom: 'pianificata',
  origin: 'lavoro',
  completedAt: null,
  deletedAt: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
  ...over,
});

describe('deadlineRisk', () => {
  it('orders by risk, not by date: past deadline first, then today, then planned after its deadline', () => {
    const soon = task({ dueDate: '2026-12-21', plannedDate: '2026-12-20' });
    const plannedLate = task({ dueDate: '2026-12-28', plannedDate: '2026-12-30' });
    const today = task({ dueDate: TODAY, plannedDate: TODAY });
    const past = task({ dueDate: '2026-12-17', plannedDate: '2026-12-16' });
    const calm = task({ dueDate: '2027-01-20', plannedDate: '2027-01-15' });
    expect(sortByRisk([soon, calm, plannedLate, today, past], TODAY).map((t) => t.id)).toEqual([
      past.id,
      today.id,
      plannedLate.id,
      soon.id,
      calm.id,
    ]);
  });

  it('says the facts in words and never a score', () => {
    const past = task({ dueDate: '2026-12-17', priority: 1 });
    const reading = riskReading(past, TODAY)!;
    expect(reading.daysLeft).toBe(-2);
    expect(reading.reasons.join(' ')).toContain('scaduto da 2 giorni');
    expect(reading.reasons.join(' ')).toContain('priorità urgente');
    const unplanned = task({ dueDate: '2026-12-24' });
    expect(riskReading(unplanned, TODAY)!.reasons.join(' ')).toContain('nessun giorno pianificato');
  });

  it('flags nothing calm, completed or deleted, and caps the band', () => {
    expect(riskReading(task({ dueDate: '2027-02-01', plannedDate: '2027-01-30' }), TODAY)).toBeNull();
    expect(riskReading(task({ dueDate: '2026-12-10', completedAt: '2026-12-18T10:00:00Z' }), TODAY)).toBeNull();
    const many = Array.from({ length: 8 }, (_, i) => task({ dueDate: `2026-12-${10 + i}` }));
    expect(watchNow(many, TODAY)).toHaveLength(5);
    expect(watchNow(many, TODAY)[0].task.dueDate).toBe('2026-12-10');
  });
});
