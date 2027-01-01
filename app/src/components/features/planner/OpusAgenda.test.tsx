import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { Task } from '../../../types/tasks';

const service = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), update: vi.fn(), complete: vi.fn(), reopen: vi.fn(), trash: vi.fn(), restore: vi.fn() }));
vi.mock('../../../services/taskService', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../../services/taskService')>()), taskService: service }));
const study = vi.hoisted(() => ({ session: vi.fn() }));
vi.mock('../../../services/studiaService', () => ({ studiaService: study }));

import { TodayView, UpcomingView } from './OpusViews';
import { plannerStore } from './plannerStore';
import { TaskSectionContext } from './taskSection';
import { appStore } from '../../../store/useAppStore';
import { resetNotifications } from '../../ui/notifications/notifications';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi, type FakeWorkRoutes } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';
import { impegniRoutes } from '../work/__fixtures__/impegni';

const TODAY = fx.TODAY;
const task = (id: string, fields: Partial<Task> = {}): Task => ({
  id, title: `Compito ${id}`, description: null, priority: 4, labels: [], position: 0, parentId: null,
  dossierId: null, dossierItemId: null, plannedDate: TODAY, plannedTime: null, dueDate: null, dueTime: null,
  recurrence: null, recurrenceFrom: 'pianificata', origin: 'lavoro', completedAt: null, deletedAt: null,
  createdAt: '2027-03-01T10:00:00.000Z', updatedAt: '2027-03-01T10:00:00.000Z', ...fields,
});
const answer = (tasks: Task[]) => ({ today: TODAY, tasks, truncated: false });

const eventToday = { ...fx.eventHearing, code: 'E-0030', title: 'Udienza di oggi', effectiveDate: TODAY, date: TODAY, daysLeft: 0 };
// The core made «Compito collegato» from this event: the task list leaves it out, the event counts it.
const eventLinked = { ...fx.eventWithTasks, code: 'E-0031', title: 'Deposito con compito', effectiveDate: '2027-03-12', date: '2027-03-12', openTasks: [{ id: 't-linked', title: 'Compito collegato', plannedDate: TODAY, dueDate: null }] };
const week = { ...fx.weekView, events: [fx.eventOverdue, eventToday, eventLinked, { ...fx.eventHearing, responsible: fx.carlo, answeringMember: fx.carlo, code: 'E-0032', title: 'Udienza di Carlo', effectiveDate: '2027-03-11', date: '2027-03-11' }] };

const routes: FakeWorkRoutes = {
  ...impegniRoutes,
  'GET /work/views/week': { data: week },
  'GET /work/events': { data: { events: week.events } },
  'GET /work/practices': { data: { practices: fx.practiceList } },
  'GET /work/members': { data: { members: fx.members } },
  'GET /work/views/area/judicial': { data: { today: TODAY, area: 'judicial', events: [eventToday] } },
};

let api: ReturnType<typeof fakeWorkApi>;
const renderView = (ui: React.ReactNode, path = '/work/prossimi') =>
  render(<MemoryRouter initialEntries={[path]}><TaskSectionContext.Provider value="work">{ui}</TaskSectionContext.Provider></MemoryRouter>);

beforeEach(() => {
  Object.values(service).forEach((fn) => fn.mockReset());
  study.session.mockReset().mockResolvedValue({ conteggi: { dovute: 0, nuove: 0 }, cards: [] });
  plannerStore.setState({ version: 0, todayCount: null, today: null, notice: null, quickAdd: null, folded: {} });
  appStore.setState({ dossiers: [] });
  service.list.mockResolvedValue(answer([task('t-free', { title: 'Compito libero' }), task('t-linked', { title: 'Compito collegato' })]));
});
afterEach(() => {
  api?.restore();
  resetWork();
  resetNotifications();
});

describe('Settimana, with Work', () => {
  beforeEach(() => {
    api = fakeWorkApi(routes);
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
  });

  it('puts the events and the tasks in the same days, what is overdue first, the task made from an event not twice', async () => {
    renderView(<UpcomingView />);
    expect(await screen.findByRole('heading', { level: 2, name: 'Settimana' })).toBeInTheDocument();
    const urgent = await screen.findByRole('region', { name: /Da guardare subito/ });
    expect(urgent).toHaveTextContent('Pagamento del contributo unificato');
    const day = screen.getByRole('region', { name: /Oggi/ });
    expect(within(day).getByText('Udienza di oggi')).toBeInTheDocument();
    expect(within(day).getByText('Compito libero')).toBeInTheDocument();
    // The linked task is the event's: said as its count, listed nowhere as a task.
    expect(screen.queryByText('Compito collegato')).toBeNull();
    expect(screen.getByText('1 compito collegato')).toBeInTheDocument();
  });

  it('leaves out the task that IS an event (an impegno): the event is the row', async () => {
    const own = { ...eventToday, impegno: { id: 't-own', priority: 1, labels: [], recurrence: null, recurrenceFrom: 'pianificata' } };
    api.restore();
    api = fakeWorkApi({ ...routes, 'GET /work/views/week': { data: { ...week, events: [own] } }, 'GET /work/events': { data: { events: [own] } } });
    service.list.mockResolvedValue(answer([task('t-free', { title: 'Compito libero' }), task('t-own', { title: 'Compito della udienza' })]));
    renderView(<UpcomingView />);
    expect(await screen.findByText('Udienza di oggi')).toBeInTheDocument();
    expect(await screen.findByText('Compito libero')).toBeInTheDocument();
    expect(screen.queryByText('Compito della udienza')).toBeNull();
  });

  it('counts events and tasks in the strip', async () => {
    renderView(<UpcomingView />);
    const strip = await screen.findByRole('list', { name: /Giorni da/ });
    await waitFor(() => expect(within(strip).getByRole('button', { name: /oggi, 2 impegni/ })).toBeInTheDocument());
  });

  it('filters the events by person from the address and leaves the tasks out, saying so', async () => {
    renderView(<UpcomingView />, `/work/prossimi?persona=${fx.memberCarlo.id}`);
    expect(await screen.findByText('Udienza di Carlo')).toBeInTheDocument();
    expect(screen.queryByText('Udienza di oggi')).toBeNull();
    expect(screen.queryByText('Compito libero')).toBeNull();
    expect(screen.getByText(/i compiti non hanno persona né area/)).toBeInTheDocument();
  });

  it('keeps the tasks in the Planner under a filter, which is of the events alone, and says so', async () => {
    const user = userEvent.setup();
    renderView(<UpcomingView />, `/work/prossimi?persona=${fx.memberCarlo.id}`);
    expect(await screen.findByText('Udienza di Carlo')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Planner' }));
    expect(within(screen.getByRole('region', { name: /Oggi/ })).getByText('Compito libero')).toBeInTheDocument();
    expect(screen.queryByText('Compito collegato')).toBeNull();
    expect(screen.queryByText(/si vedono solo gli eventi/)).toBeNull();
    expect(screen.getByText(/Il filtro vale solo per gli eventi/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Togli i filtri' }));
    expect(screen.getByText('Compito libero')).toBeInTheDocument();
    expect(screen.queryByText(/Il filtro vale solo per gli eventi/)).toBeNull();
  });

  it('says there is nothing in the Planner with a filter and no task, and lets the filter go', async () => {
    const user = userEvent.setup();
    service.list.mockResolvedValue(answer([]));
    api.restore();
    api = fakeWorkApi({ ...routes, 'GET /work/views/week': { data: { ...week, events: [eventToday] } }, 'GET /work/events': { data: { events: [eventToday] } } });
    renderView(<UpcomingView />, `/work/prossimi?persona=${fx.memberCarlo.id}`);
    await user.click(await screen.findByRole('radio', { name: 'Planner' }));
    expect(await screen.findByText('Niente in agenda nei prossimi giorni')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Togli i filtri' }));
    expect(screen.queryByText('Niente in agenda nei prossimi giorni')).toBeNull();
  });

  it('filters by area through the server’s own answer', async () => {
    renderView(<UpcomingView />, '/work/prossimi?area=judicial');
    expect(await screen.findByText('Udienza di oggi')).toBeInTheDocument();
    expect(screen.queryByText('Udienza di Carlo')).toBeNull();
  });

  it('chooses a person in the menu', async () => {
    const user = userEvent.setup();
    renderView(<UpcomingView />);
    await user.click(await screen.findByRole('button', { name: 'Per persona' }));
    expect(await screen.findByRole('menuitemradio', { name: 'Tutte le persone' })).toHaveAttribute('aria-checked', 'true');
  });
});

describe('Scadenziario, with Work', () => {
  it('lists the tasks with no date under «Senza data», at the foot, and not as today\'s', async () => {
    api = fakeWorkApi(routes);
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
    renderView(<TodayView />, '/work/scadenziario');
    const group = await screen.findByRole('region', { name: /Senza data/ });
    expect(group).toHaveTextContent('Riordinare il fascicolo');
    expect(api.work()).toContain('GET /work/impegni');
  });

  it('has no quick-add field: «Nuovo impegno» is the one way in', async () => {
    api = fakeWorkApi(routes);
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
    renderView(<TodayView />, '/work/scadenziario');
    await screen.findByText('Compito libero');
    expect(screen.queryByRole('textbox', { name: /Aggiungi un compito|Nuovo compito/i })).toBeNull();
  });

  it('lists today’s hearings and terms above the tasks, without the tasks the events made', async () => {
    api = fakeWorkApi(routes);
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
    renderView(<TodayView />, '/work/scadenziario');
    const events = await screen.findByRole('region', { name: /Udienze e termini di oggi/ });
    expect(events).toHaveTextContent('Udienza di oggi');
    expect(await screen.findByText('Compito libero')).toBeInTheDocument();
    expect(screen.queryByText('Compito collegato')).toBeNull();
  });

  it('does not say «Nessun compito per oggi» when an event is today', async () => {
    api = fakeWorkApi(routes);
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
    service.list.mockResolvedValue(answer([]));
    renderView(<TodayView />, '/work/scadenziario');
    expect(await screen.findByRole('region', { name: /Udienze e termini di oggi/ })).toBeInTheDocument();
    expect(screen.queryByText('Nessun compito per oggi')).toBeNull();
  });
});

describe('the days are the titles, with Work (rifinitura 2, R10)', () => {
  beforeEach(() => {
    api = fakeWorkApi(routes);
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
  });

  it('Oggi opens with the day in full and the hearings and terms that expire', async () => {
    renderView(<TodayView />, '/work/scadenziario');
    expect(await screen.findByText(/^Mercoledì 10 marzo 2027\. Udienze e termini: 1 scaduto, \d+ entro sette giorni\.$/)).toBeInTheDocument();
  });

  it('Settimana heads each day by its name, the date beside it and read with it', async () => {
    renderView(<UpcomingView />);
    const today = await screen.findByRole('region', { name: /^Oggi mercoledì 10 marzo/ });
    expect(within(today).getByRole('heading', { level: 3 })).toHaveTextContent('Oggi mercoledì 10 marzo');
    expect(screen.getByRole('region', { name: /^Venerdì 12 marzo/ })).toBeInTheDocument();
  });
});

describe('a read of Work that fails is never an empty agenda', () => {
  /** Routes that answer 500 until `healthy.on` is set, then as `routes` do. */
  function flaky(paths: string[]) {
    const healthy = { on: false };
    const out: FakeWorkRoutes = { ...routes };
    for (const path of paths) {
      const real = routes[path];
      out[path] = (config) => (healthy.on ? (typeof real === 'function' ? real(config) : real) : { status: 500, data: {} });
    }
    return { healthy, out };
  }
  beforeEach(() => {
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
    service.list.mockResolvedValue(answer([]));
  });

  it('Oggi: says it cannot read, never «Nessun compito per oggi», and «Riprova» brings the events back', async () => {
    const user = userEvent.setup();
    const { healthy, out } = flaky(['GET /work/views/week', 'GET /work/events', 'GET /work/impegni']);
    api = fakeWorkApi(out);
    renderView(<TodayView />, '/work/scadenziario');
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere');
    expect(screen.queryByText('Nessun compito per oggi')).toBeNull();
    // Nothing read, nothing said about the day's terms.
    expect(screen.queryByText(/Udienze e termini:|Nessuna udienza o termine/)).toBeNull();
    healthy.on = true;
    await user.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('region', { name: /Udienze e termini di oggi/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Oggi: the undated read failing alone is an error too, not an empty day', async () => {
    const { out } = flaky(['GET /work/impegni']);
    api = fakeWorkApi({ ...out, 'GET /work/views/week': { data: { ...week, events: [] } }, 'GET /work/events': { data: { events: [] } } });
    renderView(<TodayView />, '/work/scadenziario');
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere');
    expect(screen.queryByText('Nessun compito per oggi')).toBeNull();
  });

  it('Oggi: no «empty» sentence while the first read is on its way', async () => {
    let release: () => void = () => undefined;
    const hold = new Promise<void>((resolve) => { release = resolve; });
    api = fakeWorkApi(routes, hold);
    renderView(<TodayView />, '/work/scadenziario');
    await screen.findByRole('heading', { level: 2, name: 'Oggi' });
    expect(screen.queryByText('Nessun compito per oggi')).toBeNull();
    release();
    expect(await screen.findByRole('region', { name: /Udienze e termini di oggi/ })).toBeInTheDocument();
  });

  it('Oggi by pratica: the same', async () => {
    plannerStore.setState({ grouping: 'dossier' });
    const { out } = flaky(['GET /work/views/week']);
    api = fakeWorkApi(out);
    renderView(<TodayView />, '/work/scadenziario');
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere');
    expect(screen.queryByText('Nessun compito per oggi')).toBeNull();
    plannerStore.setState({ grouping: 'date' });
  });

  it('Oggi: the tasks that were read stay visible beside the error', async () => {
    service.list.mockResolvedValue(answer([task('t-free', { title: 'Compito libero' })]));
    const { out } = flaky(['GET /work/views/week']);
    api = fakeWorkApi(out);
    renderView(<TodayView />, '/work/scadenziario');
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere');
    expect(screen.getByText('Compito libero')).toBeInTheDocument();
  });

  it('Settimana: says it cannot read, never «Niente in agenda», and «Riprova» reads again', async () => {
    const user = userEvent.setup();
    const { healthy, out } = flaky(['GET /work/views/week']);
    api = fakeWorkApi(out);
    renderView(<UpcomingView />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere');
    expect(screen.queryByText(/Niente in agenda/)).toBeNull();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    healthy.on = true;
    await user.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Udienza di oggi')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the Agenda online (no Work)', () => {
  it('is the tasks alone, «Prossimi giorni», and asks Work for nothing', async () => {
    api = fakeWorkApi({});
    workStore.setState({ gate: { state: 'absent' } });
    renderView(<UpcomingView />);
    expect(await screen.findByRole('heading', { level: 2, name: 'Prossimi giorni' })).toBeInTheDocument();
    // Both tasks are listed: with no events nothing is «made from an event».
    expect(await screen.findByText('Compito libero')).toBeInTheDocument();
    expect(screen.getByText('Compito collegato')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Per persona' })).toBeNull();
    expect(api.work()).toEqual([]);
  });
});
