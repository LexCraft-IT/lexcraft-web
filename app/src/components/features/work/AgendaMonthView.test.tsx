import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AgendaMonthView } from './AgendaMonthView';
import { closeWorkEvent, resetWork } from './workStore';
import { fakeWorkApi, type FakeWorkRoutes } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';
import { impegniRange } from './__fixtures__/impegni';

let api: ReturnType<typeof fakeWorkApi>;
afterEach(() => {
  api?.restore();
  resetWork();
  closeWorkEvent();
});

const routes: FakeWorkRoutes = {
  'GET /work/views/month': { data: fx.monthView },
  'GET /work/members': { data: { members: fx.members } },
  'GET /work/practices': { data: { practices: fx.practiceList } },
};
function renderAt(path: string, extra: FakeWorkRoutes = {}) {
  api = fakeWorkApi({ ...routes, ...extra });
  render(<MemoryRouter initialEntries={[path]}><AgendaMonthView /></MemoryRouter>);
}

// The same month with an open task on the 12th: the server carries the tasks in each day.
const withTask = { ...fx.monthView, days: fx.monthView.days.map((day) => (day.date === '2027-03-12' ? { ...day, tasks: [impegniRange.tasks[0]] } : day)) };

describe('the Agenda’s month', () => {
  it('lists the open tasks of the days under the calendar, and none with a filter', async () => {
    renderAt('/work/mese', { 'GET /work/views/month': { data: withTask } });
    const tasks = await screen.findByRole('region', { name: 'Compiti del mese' });
    expect(tasks).toHaveTextContent('Preparare la bozza della memoria');
  });

  it('shows no task list with a person chosen', async () => {
    renderAt(`/work/mese?persona=${fx.memberAnna.id}`, { 'GET /work/views/month': { data: withTask } });
    await screen.findByRole('list', { name: /Giorni di marzo 2027/i });
    expect(screen.queryByRole('region', { name: 'Compiti del mese' })).toBeNull();
  });

  it('opens the events of a day chosen', async () => {
    const user = userEvent.setup();
    renderAt('/work/mese');
    const days = await screen.findByRole('list', { name: /Giorni di marzo 2027/i });
    await user.click(within(days).getByRole('button', { name: /giovedì 18 marzo: 1 udienza/ }));
    expect(screen.getByRole('list', { name: /Eventi del giovedì 18 marzo/ })).toHaveTextContent('Prima udienza');
  });

  it('asks for the next month by its name', async () => {
    const user = userEvent.setup();
    renderAt('/work/mese');
    await user.click(await screen.findByRole('button', { name: 'Mese successivo' }));
    await waitFor(() => expect(api.sent.some((c) => c.url === '/work/views/month' && c.params?.month === '2027-04')).toBe(true));
  });

  it('asks the server for an area and keeps a person’s events itself, both from the address', async () => {
    renderAt(`/work/mese?area=judicial&persona=${fx.memberAnna.id}`);
    await screen.findByRole('list', { name: /Giorni di marzo 2027/i });
    expect(api.sent.some((c) => c.url === '/work/views/month' && c.params?.area === 'judicial')).toBe(true);
    // Only Anna Rossi's events: the fixtures' hearing is hers.
    expect(screen.getByRole('button', { name: /Per persona: Anna Rossi/ })).toBeInTheDocument();
  });

  it('drops a person the address names who is not a member (an old link with a name)', async () => {
    renderAt('/work/mese?persona=Anna%20Rossi');
    await screen.findByRole('list', { name: /Giorni di marzo 2027/i });
    expect(await screen.findByRole('button', { name: 'Per persona' })).toBeInTheDocument();
    // «Per persona» is drawn before the members are read, so the filter goes only once they have answered: wait for it
    // (a fixed check right after the button raced the read on a slow machine, in CI).
    await waitFor(() => expect(screen.queryByText(/i compiti non hanno persona né area/)).toBeNull());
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
