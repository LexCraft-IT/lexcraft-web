import type { WorkImpegno, WorkImpegniRange, WorkRangeTask, WorkTaskAssignees, WorkTaskWire, WorkUndatedImpegni } from '../../../../types/work';
import type { FakeWorkRoutes } from './fakeWorkApi';
import { anna, carlo, eventHearing } from './index';

/**
 * The impegni (core spec 2026-12-04): a plain task and a hearing, each as `{ task, event, responsible }`. The tasks are the
 * core's **snake_case** wire tasks. Invented content. `impegniRoutes` is what the area's tests hand to `fakeWorkApi`.
 */
const at = '2027-03-01T09:00:00.000Z';
const taskBase: WorkTaskWire = {
  id: '7c1d2e3f-0000-4000-8000-000000000001', title: 'Preparare la bozza della memoria', description: null, priority: 3, labels: [], position: 0,
  parent_id: null, dossier_id: 'dos-0001', dossier_item_id: null, planned_date: '2027-03-12', planned_time: null, due_date: null, due_time: null,
  recurrence: null, recurrence_from: 'pianificata', origin: 'lavoro', completed_at: null, deleted_at: null, created_at: at, updated_at: at,
  work_event_id: null, is_event_task: false,
};

/** A plain task given to Carlo Neri. */
export const impegnoTask: WorkImpegno = { task: taskBase, event: null, responsible: carlo };

/** The task that IS the first hearing: its dates are the event's, its responsible the event's. */
export const impegnoHearing: WorkImpegno = {
  task: { ...taskBase, id: '7c1d2e3f-0000-4000-8000-000000000002', title: eventHearing.title, priority: 1, planned_date: eventHearing.effectiveDate, planned_time: eventHearing.time, due_date: eventHearing.effectiveDate, work_event_id: 'evt-0001', is_event_task: true },
  event: eventHearing,
  responsible: anna,
};

const rangeTask: WorkRangeTask = { ...taskBase, day: taskBase.planned_date, practice: 'P-001', responsible: carlo };
export const impegniRange: WorkImpegniRange = { from: '2027-03-01', to: '2027-03-31', tasks: [rangeTask], events: [eventHearing] };
export const impegniUndated: WorkUndatedImpegni = {
  tasks: [{ ...taskBase, id: '7c1d2e3f-0000-4000-8000-000000000003', title: 'Riordinare il fascicolo', planned_date: null, dossier_id: null, responsible: null }],
};
export const taskAssignees: WorkTaskAssignees = { scope: 'firm', assignees: [{ task: taskBase.id, assignee: carlo }] };

export const impegniRoutes: FakeWorkRoutes = {
  'GET /work/impegni': (config) => ({ data: config.params?.undated === 'true' ? impegniUndated : impegniRange }),
  'POST /work/impegni': { status: 201, data: impegnoTask },
  [`GET /work/impegni/${taskBase.id}`]: { data: impegnoTask },
  [`PATCH /work/impegni/${taskBase.id}`]: { data: impegnoTask },
  [`POST /work/impegni/${taskBase.id}/complete`]: { data: { ...impegnoTask, recurred: null } },
  [`DELETE /work/impegni/${taskBase.id}`]: { data: { id: taskBase.id, deletedAt: at, event: null } },
  'GET /work/tasks/assignees': { data: taskAssignees },
  [`POST /work/tasks/${taskBase.id}/assignee`]: { data: { task: taskBase.id, assignee: carlo, assigneeUserId: null } },
};
