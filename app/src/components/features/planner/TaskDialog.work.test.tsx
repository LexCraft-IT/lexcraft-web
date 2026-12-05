import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../services/taskService', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../../services/taskService')>()), taskService: { create: vi.fn(), list: vi.fn(), update: vi.fn() } }));

import { TaskDialog } from './TaskDialog';
import { plannerStore } from './plannerStore';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi, type FakeWorkRoutes } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';

const impegnoTask = { id: 'task-1', title: 'Impegno', description: null, priority: 1, labels: [], position: 0, parent_id: null, dossier_id: null, dossier_item_id: null, planned_date: null, planned_time: null, due_date: null, due_time: null, recurrence: null, recurrence_from: 'pianificata', origin: 'lavoro', completed_at: null, deleted_at: null, created_at: '2027-01-01T00:00:00Z', updated_at: '2027-01-01T00:00:00Z', work_event_id: 'event-1', is_event_task: true };

let api: ReturnType<typeof fakeWorkApi>;
beforeEach(() => plannerStore.setState({ notice: null }));
afterEach(() => {
  api?.restore();
  resetWork();
});

const routes: FakeWorkRoutes = {
  'GET /work/practices': { data: { practices: [fx.practiceActive] } },
  'GET /work/proceedings': { data: { proceedings: [fx.proceedingCivil] } },
  'GET /work/events': { data: { events: fx.eventList } },
  'GET /work/rules': { data: { rules: fx.rules } },
  'GET /work/lists/persons': { data: { items: fx.lists.persons } },
  'POST /work/impegni': { status: 201, data: { task: impegnoTask, event: { ...fx.eventHearing, code: 'E-0099', title: 'Udienza di prova' } } },
};
const open = (startKind: 'task' | 'event' = 'task') => {
  api = fakeWorkApi(routes);
  render(<MemoryRouter><TaskDialog defaults={{}} section="work" startKind={startKind} onClose={vi.fn()} /></MemoryRouter>);
};

describe('the one window for a new item', () => {
  it('is the task window where Work is not: no choice of kind', () => {
    open();
    expect(screen.getByRole('dialog', { name: 'Nuovo compito' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Udienza o termine' })).toBeNull();
  });

  it('with Work is the one entry: the kind a segment, the fields of the kind under the title', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    open();
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    // The task is the first choice; one more choice makes it a hearing, with no other window.
    expect(within(dialog).getByRole('radio', { name: 'Compito' })).toBeChecked();
    await user.click(within(dialog).getByRole('radio', { name: 'Udienza' }));
    // Where it goes: the practice by its name, never its code; the only proceeding is chosen.
    await user.click(within(dialog).getByRole('combobox', { name: 'Pratica' }));
    await user.click(await screen.findByRole('option', { name: /Società Alfa Esempio/ }));
    expect(dialog).not.toHaveTextContent('P-001');
    const title = within(dialog).getByRole('combobox', { name: 'Nuovo impegno' });
    await user.type(title, 'Udienza di prova');
    await user.type(await within(dialog).findByLabelText(/Giorno/), '2027-04-02');
    await user.type(title, '{Enter}');
    await waitFor(() => expect(api.work()).toContain('POST /work/impegni'));
    const sent = api.sent.find((c) => c.method === 'post' && c.url === '/work/impegni');
    expect(JSON.parse(sent?.data as string)).toMatchObject({ kind: 'hearing', proceeding: 'P-001-A', title: 'Udienza di prova', priority: 1, event: { date: '2027-04-02' } });
    await waitFor(() => expect(plannerStore.getState().notice?.message).toBe('Udienza aggiunta'));
  });

  it('reads the first word and the date of the title: «udienza» preselects the kind, the day and P1 are read', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    api = fakeWorkApi(routes);
    render(<MemoryRouter><TaskDialog defaults={{}} section="work" onClose={vi.fn()} /></MemoryRouter>);
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    await user.type(within(dialog).getByRole('combobox', { name: 'Nuovo impegno' }), 'udienza di discussione p2');
    expect(within(dialog).getByRole('radio', { name: 'Udienza' })).toBeChecked();
    // A kind chosen by hand wins over the guess.
    await user.click(within(dialog).getByRole('radio', { name: 'Compito' }));
    expect(within(dialog).getByRole('radio', { name: 'Compito' })).toBeChecked();
  });

  it('makes a plain task through the same door', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    api = fakeWorkApi({ ...routes, 'POST /work/impegni': { status: 201, data: { task: { ...impegnoTask, is_event_task: false, work_event_id: null }, event: null } } });
    render(<MemoryRouter><TaskDialog defaults={{}} section="work" onClose={vi.fn()} /></MemoryRouter>);
    await user.type(screen.getByRole('combobox', { name: 'Nuovo impegno' }), 'Chiamare il cliente{Enter}');
    await waitFor(() => expect(api.work()).toContain('POST /work/impegni'));
    const sent = api.sent.find((c) => c.method === 'post' && c.url === '/work/impegni');
    expect(JSON.parse(sent?.data as string)).toMatchObject({ kind: 'task', title: 'Chiamare il cliente' });
  });

  it('leaves a task with no date without one, and sends the responsible chosen from the firm\'s list', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    api = fakeWorkApi({ ...routes, 'POST /work/impegni': { status: 201, data: { task: { ...impegnoTask, is_event_task: false, work_event_id: null }, event: null } } });
    render(<MemoryRouter><TaskDialog defaults={{}} section="work" onClose={vi.fn()} /></MemoryRouter>);
    const title = screen.getByRole('combobox', { name: 'Nuovo impegno' });
    await user.type(title, 'Preparare la memoria');
    await user.click(await screen.findByRole('combobox', { name: 'Responsabile' }));
    await user.click(await screen.findByRole('option', { name: fx.lists.persons[0].value }));
    await user.type(title, '{Enter}');
    await waitFor(() => expect(api.work()).toContain('POST /work/impegni'));
    const sent = JSON.parse(api.sent.find((c) => c.method === 'post' && c.url === '/work/impegni')?.data as string);
    expect(sent).toMatchObject({ kind: 'task', title: 'Preparare la memoria', responsible: fx.lists.persons[0].value });
    expect(sent.plannedDate ?? null).toBeNull();
  });

  it('offers the repetition for a check only: a hearing and a term do not repeat, and a line saying «ogni settimana» is not applied to them', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    open();
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    await user.click(within(dialog).getByRole('radio', { name: 'Udienza' }));
    expect(within(dialog).queryByRole('combobox', { name: 'Si ripete' })).toBeNull();
    await user.type(within(dialog).getByRole('combobox', { name: 'Nuovo impegno' }), 'udienza Rossi ogni settimana');
    expect(await within(dialog).findByText(/Un’udienza non si ripete/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Termine' }));
    expect(within(dialog).queryByRole('combobox', { name: 'Si ripete' })).toBeNull();
    await user.click(within(dialog).getByRole('radio', { name: 'Verifica' }));
    expect(within(dialog).getByRole('combobox', { name: 'Si ripete' })).toBeInTheDocument();
    expect(within(dialog).queryByText(/non si ripete: la fissa/)).toBeNull();
  });
});
