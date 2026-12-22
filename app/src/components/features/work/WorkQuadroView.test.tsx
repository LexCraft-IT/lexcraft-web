import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { WorkQuadroView } from './WorkQuadroView';
import { closeWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';
import { plannerStore } from '../planner/plannerStore';
import { appStore } from '../../../store/useAppStore';
import type { WorkTaskWire } from '../../../types/work';

let api: ReturnType<typeof fakeWorkApi>;

beforeEach(() => {
  plannerStore.setState({ version: 0, todayCount: null, today: null, notice: null });
  resetWork();
  workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
});
afterEach(() => {
  api?.restore();
  closeWorkEvent();
});

const today = { ...fx.eventHearing, code: 'E-0020', title: 'Udienza di oggi', date: fx.TODAY, effectiveDate: fx.TODAY, daysLeft: 0, time: '11:30', responsible: 'Anna Rossi' };
/** A plain task as `/api/tasks` writes it (snake_case); the planner's own lists answer the tasks of a day, not the events. */
const taskWire = (id: string, title: string, fields: Partial<WorkTaskWire> = {}): WorkTaskWire => ({
  id, title, description: null, priority: 4, labels: [], position: 0, parent_id: null, dossier_id: null, dossier_item_id: null,
  planned_date: null, planned_time: null, due_date: null, due_time: null, recurrence: null, recurrence_from: 'pianificata', origin: 'lavoro',
  completed_at: null, deleted_at: null, created_at: '2027-03-01T09:00:00.000Z', updated_at: '2027-03-01T09:00:00.000Z', work_event_id: null, is_event_task: false,
  ...fields,
});
const tasksRoute = (views: { today?: WorkTaskWire[]; upcoming?: WorkTaskWire[] } = {}) => ({
  'GET /tasks': (config: { params?: { view?: string } }) => ({
    data: { today: fx.TODAY, tasks: (config.params?.view === 'today' ? views.today : config.params?.view === 'upcoming' ? views.upcoming : []) ?? [], truncated: false },
  }),
});

const routes = {
  ...tasksRoute(),
  'GET /work/views/week': { data: { ...fx.weekView, events: [today, ...fx.weekView.events] } },
  'GET /work/events': { data: { events: [today, ...fx.eventList] } },
};

const withNames = { ...routes, 'GET /work/practices': { data: { practices: fx.practiceList } } };

describe('WorkQuadroView', () => {
  it('draws Oggi, what is late and the next seven days as lists, and the load per person, from today\'s backend only', async () => {
    api = fakeWorkApi(withNames);
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    const oggi = await screen.findByText('Udienza di oggi');
    const box = oggi.closest('[data-quadro="oggi"]') as HTMLElement;
    expect(box).toHaveTextContent('11:30');
    // The late deadline and the alarms are counted in Oggi, once; the list of what is late is its own box.
    expect(box).toHaveTextContent('1 in ritardo');
    expect(within(screen.getByRole('list', { name: 'In ritardo' })).getByText('Pagamento del contributo unificato')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Prossimi 7 giorni' })).toHaveTextContent('Controllo della riserva del giudice');
    expect(screen.getByRole('heading', { name: /Prossimi 7 giorni/ })).toBeInTheDocument();
    const load = await screen.findByRole('list', { name: 'Eventi aperti per persona' });
    expect(within(load).getByText('Anna Rossi')).toHaveAttribute('href', `/work/prossimi?persona=${fx.memberAnna.id}`);
    // Said once: no second box for the same deadlines or the alarms, and no figure cards.
    for (const name of [/Termini della settimana/, /Prossimi termini/, /Udienze della settimana/, /^Allarmi/]) expect(screen.queryByRole('heading', { name })).toBeNull();
    // The blocks that need backend that does not exist (hours, amounts, contacts, documents) are not drawn.
    for (const name of [/^Ore/, /Da fatturare/, /Soggetti/, /Documenti/]) expect(screen.queryByRole('heading', { name })).toBeNull();
  });

  it('writes «Giornata» once, over the events with no hour, and the hour on the ones that have it', async () => {
    const noHour = { ...today, code: 'E-0021', title: 'Termine di giornata', time: null, type: 'deadline' as const };
    api = fakeWorkApi({
      ...withNames,
      'GET /work/views/week': { data: { ...fx.weekView, events: [today, noHour, { ...noHour, code: 'E-0022', title: 'Altro termine di giornata' }] } },
    });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    await screen.findByText('Termine di giornata');
    expect(screen.getAllByText('Giornata')).toHaveLength(1);
    expect(screen.getByText('11:30')).toBeInTheDocument();
  });

  it('names the practice, never its code', async () => {
    api = fakeWorkApi(withNames);
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    await screen.findByText('Udienza di oggi');
    await waitFor(() => expect(screen.getAllByText(/Società Alfa Esempio S\.r\.l\./).length).toBeGreaterThan(0));
    expect(screen.queryByText(/P-001/)).toBeNull();
  });

  it('says in words what is empty: no late, no open events, an empty week', async () => {
    api = fakeWorkApi({
      ...withNames,
      'GET /work/views/week': { data: { ...fx.weekView, events: [] } },
      'GET /work/events': { data: { events: [] } },
    });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    expect(await screen.findByText('Niente in scadenza né in udienza oggi.')).toBeInTheDocument();
    expect(screen.getByText('Nessun termine, udienza o compito nei prossimi 7 giorni.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'In ritardo' })).toBeNull();
    expect(screen.getByText('Niente in ritardo.')).toBeInTheDocument();
    expect(await screen.findByText('Nessun evento aperto.')).toBeInTheDocument();
  });

  it('says so, with «Riprova», when the week cannot be read', async () => {
    api = fakeWorkApi({ ...withNames, 'GET /work/views/week': { status: 500, data: { detail: 'x' } } });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeInTheDocument();
  });
});

describe('WorkQuadroView: the plain tasks', () => {
  const urgent = taskWire('tsk-urgent', 'Telefonare al cliente', { priority: 1, planned_date: fx.TODAY, dossier_id: 'dos-0001' });
  const quiet = taskWire('tsk-quiet', 'Archiviare la posta', { planned_date: fx.TODAY, planned_time: '09:00' });
  const late = taskWire('tsk-late', 'Rispondere alla diffida', { planned_date: '2027-03-08' });
  const missed = taskWire('tsk-missed', 'Versare il contributo', { planned_date: '2027-03-12', due_date: '2027-03-09', priority: 2 });
  const soon = taskWire('tsk-soon', 'Preparare la memoria', { planned_date: '2027-03-12', priority: 3 });
  const noEvents = { 'GET /work/views/week': { data: { ...fx.weekView, events: [] } }, 'GET /work/events': { data: { events: [] } } };

  beforeEach(() => {
    appStore.setState({ dossiers: [{ id: 'dos-0001', title: 'Alfa contro Beta', createdAt: '', items: [], kind: 'lavoro' }] });
  });

  it('shows a task for today, urgent, in Oggi: the planner lists it, and so does the Quadro', async () => {
    api = fakeWorkApi({ ...withNames, ...noEvents, ...tasksRoute({ today: [urgent, quiet], upcoming: [urgent, quiet] }) });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    const box = (await screen.findByText('Telefonare al cliente')).closest('[data-quadro="oggi"]') as HTMLElement;
    expect(within(box).getByText('Urgente')).toBeInTheDocument();
    // The practice by its name, never its code; the sentence of nothing today is gone, and the count says «2 compiti».
    expect(box).toHaveTextContent('Compito · Alfa contro Beta');
    expect(box).toHaveTextContent('2 compiti');
    expect(box).not.toHaveTextContent('Niente in scadenza né in udienza oggi.');
    // (A code comment drawn as text once: the page says nothing but its boxes.)
    expect(document.body).not.toHaveTextContent('Two columns');
    expect(within(box).getByText('Archiviare la posta')).toBeInTheDocument();
    expect(within(box).getByText('09:00')).toBeInTheDocument();
    // Once: today's tasks are not in the next seven days too.
    expect(screen.queryByRole('list', { name: 'Prossimi 7 giorni' })).toBeNull();
  });

  it('puts the tasks of a past day or a past deadline among the late ones, and the next ones among the next seven days', async () => {
    api = fakeWorkApi({ ...withNames, ...noEvents, ...tasksRoute({ today: [late, missed], upcoming: [missed, soon] }) });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    const lateList = await screen.findByRole('list', { name: 'In ritardo' });
    // The deadline past first (09 March), then the day past (08 March) — by the day each is late on: the oldest first.
    expect(within(lateList).getAllByRole('listitem').map((row) => row.querySelector('span.text-sm')?.textContent)).toEqual(['Rispondere alla diffida', 'Versare il contributo']);
    expect(screen.getByText(/2 in ritardo/)).toBeInTheDocument();
    const coming = screen.getByRole('list', { name: 'Prossimi 7 giorni' });
    // «Versare il contributo» is late: it is not also in the week; the task of the 12th is.
    expect(within(coming).getAllByRole('listitem')).toHaveLength(1);
    expect(coming).toHaveTextContent('Preparare la memoria');
    expect(coming).toHaveTextContent('Compito');
    expect(screen.getByRole('heading', { name: /Prossimi 7 giorni/ }).closest('section, div')).toHaveTextContent('1 compito');
  });

  it('leaves out the tasks an event made and the task that is an event: the event is the row', async () => {
    const made = taskWire('tsk-0001', 'Preparare il documento', { planned_date: fx.TODAY });
    const itself = taskWire('tsk-event', 'Prima udienza', { planned_date: fx.TODAY, is_event_task: true });
    const sub = taskWire('tsk-sub', 'Sottocompito del documento', { planned_date: fx.TODAY, parent_id: 'tsk-0001' });
    const plain = taskWire('tsk-plain', 'Un compito semplice', { planned_date: fx.TODAY });
    api = fakeWorkApi({
      ...withNames,
      'GET /work/views/week': { data: { ...fx.weekView, events: [{ ...today, openTasks: [{ id: 'tsk-0001', title: 'Preparare il documento', plannedDate: fx.TODAY, dueDate: null }] }] } },
      'GET /work/events': { data: { events: [] } },
      ...tasksRoute({ today: [made, itself, sub, plain], upcoming: [] }),
    });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    const box = (await screen.findByText('Un compito semplice')).closest('[data-quadro="oggi"]') as HTMLElement;
    expect(within(box).getByText('Udienza di oggi')).toBeInTheDocument();
    for (const title of ['Preparare il documento', 'Prima udienza', 'Sottocompito del documento']) expect(within(box).queryByText(title)).toBeNull();
    expect(box).toHaveTextContent('1 compito');
  });

  it("opens the task's sheet from its row, over the Quadro", async () => {
    api = fakeWorkApi({ ...withNames, ...noEvents, ...tasksRoute({ today: [urgent], upcoming: [] }), 'GET /tasks/tsk-urgent': { data: urgent } });
    const user = userEvent.setup();
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: /Telefonare al cliente/ }));
    expect(await screen.findByRole('dialog', { name: /Telefonare al cliente/ })).toBeInTheDocument();
  });

  it('says so, with «Riprova», when the tasks cannot be read, and keeps the events', async () => {
    api = fakeWorkApi({ ...withNames, 'GET /tasks': { status: 500, data: { detail: 'x' } } });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    expect(await screen.findByRole('button', { name: 'Riprova' })).toBeInTheDocument();
    expect(await screen.findByText('Udienza di oggi')).toBeInTheDocument();
  });

  it('reads the planner\'s two dated lists, and only Work\'s tasks of them', async () => {
    const study = taskWire('tsk-study', 'Ripasso delle schede', { planned_date: fx.TODAY, origin: 'studio' });
    api = fakeWorkApi({ ...withNames, ...noEvents, ...tasksRoute({ today: [urgent, study], upcoming: [] }) });
    render(<MemoryRouter><WorkQuadroView /></MemoryRouter>);
    await screen.findByText('Telefonare al cliente');
    expect(screen.queryByText('Ripasso delle schede')).toBeNull();
    const views = api.sent.filter((call) => call.url === '/tasks').map((call) => (call.params as { view: string }).view).sort();
    expect(views).toEqual(['today', 'upcoming']);
  });
});
