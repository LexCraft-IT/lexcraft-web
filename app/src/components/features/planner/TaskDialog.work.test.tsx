import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../services/taskService', () => ({ taskService: { create: vi.fn(), list: vi.fn(), update: vi.fn() } }));

import { TaskDialog } from './TaskDialog';
import { plannerStore } from './plannerStore';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi, type FakeWorkRoutes } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';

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
  'POST /work/events': { status: 201, data: { ...fx.eventHearing, code: 'E-0099', title: 'Udienza di prova' } },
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

  it('with Work offers a task or a hearing or term, and makes the event where it belongs', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    open();
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    // The task is the first choice, with its fields.
    expect(within(dialog).getByRole('radio', { name: 'Compito' })).toBeChecked();
    await user.click(within(dialog).getByRole('radio', { name: 'Udienza o termine' }));
    // Where it goes: the practice by its name, never its code; the only proceeding is chosen.
    await user.click(within(dialog).getByRole('combobox', { name: 'Pratica' }));
    await user.click(await screen.findByRole('option', { name: /Società Alfa Esempio/ }));
    const form = await within(dialog).findByRole('form', { name: /Nuovo evento/ });
    expect(dialog).not.toHaveTextContent('P-001');
    await user.type(within(form).getByLabelText(/Titolo/), 'Udienza di prova');
    await user.type(within(form).getByLabelText(/Giorno/), '2027-04-02');
    await user.click(within(form).getByRole('button', { name: /Salva/ }));
    await waitFor(() => expect(api.work()).toContain('POST /work/events'));
    const sent = api.sent.find((c) => c.method === 'post' && c.url === '/work/events');
    expect(JSON.parse(sent?.data as string)).toMatchObject({ proceeding: 'P-001-A', title: 'Udienza di prova', date: '2027-04-02' });
    await waitFor(() => expect(plannerStore.getState().notice?.message).toBe('Evento aggiunto'));
  });

  it('can open on the event, with the title already typed in the quick add', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    const user = userEvent.setup();
    api = fakeWorkApi(routes);
    render(<MemoryRouter><TaskDialog defaults={{ title: 'Memoria difensiva' }} section="work" startKind="event" onClose={vi.fn()} /></MemoryRouter>);
    const dialog = screen.getByRole('dialog', { name: 'Nuovo impegno' });
    expect(within(dialog).getByRole('radio', { name: 'Udienza o termine' })).toBeChecked();
    await user.click(within(dialog).getByRole('combobox', { name: 'Pratica' }));
    await user.click(await screen.findByRole('option', { name: /Società Alfa Esempio/ }));
    expect(await within(dialog).findByLabelText(/Titolo/)).toHaveValue('Memoria difensiva');
  });
});
