import { describe, expect, it } from 'vitest';
import type { Task } from '../../../types/tasks';
import { planReschedule } from './reschedulePlan';

// Invented tasks only.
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

describe('planReschedule', () => {
  it('moves the root and its open subtasks by the same days, keeping the shape', () => {
    const root = task({ plannedDate: '2026-12-21', dueDate: '2026-12-28' });
    const child = task({ parentId: root.id, plannedDate: '2026-12-22' });
    const grandchild = task({ parentId: child.id, plannedDate: '2026-12-23' });
    const undated = task({ parentId: root.id });
    const done = task({ parentId: root.id, plannedDate: '2026-12-22', completedAt: '2026-12-19T10:00:00Z' });
    const plan = planReschedule([root, child, grandchild, undated, done], root.id, '2026-12-24')!;
    expect(plan.delta).toBe(3);
    expect(plan.followers).toBe(2);
    expect(plan.moves).toEqual([
      { id: root.id, from: '2026-12-21', to: '2026-12-24' },
      { id: child.id, from: '2026-12-22', to: '2026-12-25' },
      { id: grandchild.id, from: '2026-12-23', to: '2026-12-26' },
    ]);
  });

  it('writes a planned day for a task shown by its deadline alone, and undoes to null', () => {
    const root = task({ dueDate: '2026-12-22' });
    const plan = planReschedule([root], root.id, '2026-12-20')!;
    expect(plan.moves).toEqual([{ id: root.id, from: null, to: '2026-12-20' }]);
  });

  it('does nothing on the same day, for a closed task, or for an unknown id', () => {
    const root = task({ plannedDate: '2026-12-21' });
    expect(planReschedule([root], root.id, '2026-12-21')).toBeNull();
    expect(planReschedule([{ ...root, completedAt: '2026-12-19T10:00:00Z' }], root.id, '2026-12-22')).toBeNull();
    expect(planReschedule([root], 'nope', '2026-12-22')).toBeNull();
  });
});
