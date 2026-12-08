import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkConflictError, workService } from '../workService';
import { fakeWorkApi } from '../../components/features/work/__fixtures__/fakeWorkApi';
import * as fx from '../../components/features/work/__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;
afterEach(() => {
  api?.restore();
  vi.restoreAllMocks();
});

describe('workService.status', () => {
  it('answers the status on 200', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    await expect(workService.status()).resolves.toEqual(fx.status);
  });

  it('answers null on 404: Work is absent, not an error', async () => {
    api = fakeWorkApi({});
    await expect(workService.status()).resolves.toBeNull();
  });

  it('throws any other failure, so the gate is left as it was', async () => {
    api = fakeWorkApi({ 'GET /work/status': { status: 500, data: { detail: 'Errore.' } } });
    await expect(workService.status()).rejects.toMatchObject({ status: 500 });
  });

  it('does not turn the 404 of another route into null', async () => {
    api = fakeWorkApi({});
    await expect(workService.getPractice('P-999')).rejects.toMatchObject({ status: 404 });
  });
});

describe('a 409', () => {
  it('is a WorkConflictError carrying the server\'s Italian detail, stale for a version conflict', async () => {
    api = fakeWorkApi({ 'PATCH /work/events/E-0001': { status: 409, data: { detail: 'La scheda è stata modificata altrove: ricaricarla e riprovare.', error: 'version_conflict' } } });
    const failure = await workService.updateEvent('E-0001', { version: 1, title: 'x' }).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(WorkConflictError);
    expect(failure).toMatchObject({ status: 409, stale: true, message: 'La scheda è stata modificata altrove: ricaricarla e riprovare.' });
  });

  it('is not stale for a refusal of another kind', async () => {
    api = fakeWorkApi({ 'POST /work/alerts/E-0001.2027-03-10.to_do.due/snooze': { status: 409, data: { detail: 'Non si può rinviare oltre la scadenza.' } } });
    const failure = await workService.snoozeAlert('E-0001.2027-03-10.to_do.due', '2027-03-10T10:00:00+01:00').catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(WorkConflictError);
    expect(failure).toMatchObject({ stale: false, message: 'Non si può rinviare oltre la scadenza.' });
  });

  it('lets a 400 pass as api.ts shapes it', async () => {
    api = fakeWorkApi({ 'POST /work/events/E-0001/held': { status: 400, data: { detail: "Per un'udienza giudiziale serve l'esito." } } });
    await expect(workService.markHeld('E-0001', { version: 1 })).rejects.toMatchObject({ status: 400, message: "Per un'udienza giudiziale serve l'esito." });
  });

  it('logs nothing: a failure carries a status, never a value', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    api = fakeWorkApi({ 'PATCH /work/practices/P-001': { status: 409, data: { detail: 'x', error: 'version_conflict' } } });
    await workService.updatePractice('P-001', { version: 1, notes: 'Nome inventato' }).catch(() => {});
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});

describe('the routes', () => {
  it('unwraps the lists the server wraps', async () => {
    api = fakeWorkApi({
      'GET /work/practices': { data: { practices: fx.practiceList } },
      'GET /work/holidays': { data: { holidays: fx.holidays } },
      'GET /work/lists/courts': { data: { items: fx.lists.courts } },
      'GET /work/members': { data: { members: fx.members } },
      'GET /work/classes': { data: { classes: fx.classes } },
    });
    await expect(workService.listPractices({ trashed: false })).resolves.toEqual(fx.practiceList);
    await expect(workService.holidays()).resolves.toEqual(fx.holidays);
    await expect(workService.list('courts')).resolves.toEqual(fx.lists.courts);
    await expect(workService.members()).resolves.toEqual(fx.members);
    await expect(workService.classes()).resolves.toEqual(fx.classes);
    expect(api.sent[0].params).toEqual({ trashed: 'false' });
  });

  it('names the version of a delete in the query, and encodes a code', async () => {
    api = fakeWorkApi({ 'DELETE /work/events/E-0001': { data: { code: 'E-0001', version: 2 } } });
    await expect(workService.trashEvent('E-0001', 1)).resolves.toEqual({ code: 'E-0001', version: 2 });
    expect(api.sent[0].params).toEqual({ version: 1 });
    expect(api.sent[0].headers['X-VisuaLex-Client']).toBe('web');
  });

  it('maps the tasks an event generated from the planner\'s snake_case', async () => {
    const wire = {
      id: 't1', title: 'Preparare', description: null, priority: 4, labels: [], position: 0, parent_id: null, dossier_id: 'd1', dossier_item_id: null,
      planned_date: '2027-04-10', planned_time: null, due_date: '2027-04-17', due_time: null, recurrence: null, recurrence_from: 'pianificata',
      origin: 'lavoro', completed_at: null, deleted_at: null, created_at: '2027-03-10T09:00:00Z', updated_at: '2027-03-10T09:00:00Z',
    };
    api = fakeWorkApi({ 'POST /work/events/E-0002/tasks': { status: 201, data: { event: 'E-0002', tasks: [{ ...wire, work_event: 'E-0002', subtasks: [{ ...wire, id: 't2', parent_id: 't1' }] }] } } });
    const answer = await workService.createEventTasks('E-0002', { proposals: [{ template: 'tpl-0001' }] });
    expect(answer.tasks[0]).toMatchObject({ id: 't1', plannedDate: '2027-04-10', dueDate: '2027-04-17', workEvent: 'E-0002' });
    expect(answer.tasks[0].subtasks[0]).toMatchObject({ id: 't2', parentId: 't1' });
  });
});
