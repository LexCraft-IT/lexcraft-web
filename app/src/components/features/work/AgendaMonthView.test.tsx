import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AgendaMonthView } from './AgendaMonthView';
import { closeWorkEvent, resetWork } from './workStore';
import { fakeWorkApi, type FakeWorkRoutes } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;
afterEach(() => {
  api?.restore();
  resetWork();
  closeWorkEvent();
});

const routes: FakeWorkRoutes = {
  'GET /work/views/month': { data: fx.monthView },
  'GET /work/lists/persons': { data: { items: fx.lists.persons } },
  'GET /work/practices': { data: { practices: fx.practiceList } },
};
function renderAt(path: string, extra: FakeWorkRoutes = {}) {
  api = fakeWorkApi({ ...routes, ...extra });
  render(<MemoryRouter initialEntries={[path]}><AgendaMonthView /></MemoryRouter>);
}

describe('the Agenda’s month', () => {
  it('opens the events of a day chosen', async () => {
    const user = userEvent.setup();
    renderAt('/work/mese');
    const days = await screen.findByRole('list', { name: /Giorni di marzo 2027/i });
    await user.click(within(days).getByRole('button', { name: /giovedì 18 marzo: 1 udienza/ }));
    expect(screen.getByRole('list', { name: /Eventi del giovedì 18 marzo/ })).toHaveTextContent('Prima udienza');
  });

  it('lists the open tasks of a day with its events, and counts them in the grid', async () => {
    const user = userEvent.setup();
    const wire = { id: 'task-12', title: 'Preparare la memoria', description: null, priority: 2, labels: [], position: 0, parent_id: null, dossier_id: null, dossier_item_id: null, planned_date: '2027-03-12', planned_time: null, due_date: null, due_time: null, recurrence: null, recurrence_from: 'pianificata', origin: 'lavoro', completed_at: null, deleted_at: null, created_at: '2027-01-01T00:00:00Z', updated_at: '2027-01-01T00:00:00Z', work_event_id: null, is_event_task: false, responsible: null };
    const month = { ...fx.monthView, days: fx.monthView.days.map((day) => (day.date === '2027-03-12' ? { ...day, tasks: [wire] } : day)) };
    renderAt('/work/mese', { 'GET /work/views/month': { data: month } });
    const days = await screen.findByRole('list', { name: /Giorni di marzo 2027/i });
    await user.click(within(days).getByRole('button', { name: /venerdì 12 marzo: 1 verifica, 1 compito/ }));
    expect(await screen.findByRole('list', { name: /Compiti del venerdì 12 marzo/ })).toHaveTextContent('Preparare la memoria');
  });

  it('asks for the next month by its name', async () => {
    const user = userEvent.setup();
    renderAt('/work/mese');
    await user.click(await screen.findByRole('button', { name: 'Mese successivo' }));
    await waitFor(() => expect(api.sent.some((c) => c.url === '/work/views/month' && c.params?.month === '2027-04')).toBe(true));
  });

  it('asks the server for an area and keeps a person’s events itself, both from the address', async () => {
    renderAt('/work/mese?area=judicial&persona=Anna%20Rossi');
    await screen.findByRole('list', { name: /Giorni di marzo 2027/i });
    expect(api.sent.some((c) => c.url === '/work/views/month' && c.params?.area === 'judicial')).toBe(true);
    // Only Anna Rossi's events: the fixtures' hearing is hers.
    expect(screen.getByRole('button', { name: /Per persona: Anna Rossi/ })).toBeInTheDocument();
  });

  it('says so when the read fails, and reads again on «Riprova»', async () => {
    const user = userEvent.setup();
    renderAt('/work/mese', { 'GET /work/views/month': { status: 500, data: { detail: 'x' } } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere i dati.');
    await user.click(screen.getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(api.work().filter((r) => r === 'GET /work/views/month').length).toBe(2));
  });

  it('chooses an area from the menu', async () => {
    const user = userEvent.setup();
    renderAt('/work/mese');
    await user.click(await screen.findByRole('button', { name: 'Per area' }));
    expect(await screen.findByRole('menuitemradio', { name: 'Giudiziale' })).toBeInTheDocument();
  });
});
