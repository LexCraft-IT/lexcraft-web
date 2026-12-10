import { afterEach, describe, expect, it } from 'vitest';
import { taskService } from '../taskService';
import { fakeWorkApi } from '../../components/features/work/__fixtures__/fakeWorkApi';

const wire = (id: string, extra: Record<string, unknown> = {}) => ({
  id, title: `Compito ${id}`, description: null, priority: 4, labels: [], position: 0, parent_id: null, dossier_id: null,
  dossier_item_id: null, planned_date: '2027-03-10', planned_time: null, due_date: null, due_time: null, recurrence: null,
  recurrence_from: 'pianificata', origin: 'lavoro', completed_at: null, deleted_at: null,
  created_at: '2027-03-01T10:00:00.000Z', updated_at: '2027-03-01T10:00:00.000Z', ...extra,
});

let api: ReturnType<typeof fakeWorkApi>;
afterEach(() => api?.restore());

describe('taskService.list', () => {
  it('maps the desktop app’s link to an event, and never lists the task that IS an event', async () => {
    api = fakeWorkApi({
      'GET /tasks': {
        data: {
          today: '2027-03-10',
          truncated: false,
          tasks: [
            wire('t-free'),
            wire('t-made', { work_event_id: 'ev-1', is_event_task: false }),
            wire('t-own', { work_event_id: 'ev-1', is_event_task: true }),
          ],
        },
      },
    });
    const { tasks } = await taskService.list('today');
    expect(tasks.map((task) => task.id)).toEqual(['t-free', 't-made']);
    // Online the server sends neither field: the task carries none.
    expect(tasks[0]).not.toHaveProperty('workEventId');
    expect(tasks[1]).toMatchObject({ workEventId: 'ev-1', isEventTask: false });
  });
});
