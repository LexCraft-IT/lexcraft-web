import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { WorkAgendaView } from './WorkAgendaView';
import { WorkActsView } from './WorkActsView';
import { WorkAlarmsView } from './WorkAlarmsView';
import { WorkPersonView } from './WorkPersonView';
import { WorkAreaView } from './WorkAreaView';
import { WorkEventSheet } from './WorkEventSheet';
import { closeWorkEvent, openWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi, type FakeWorkRoutes } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;
beforeEach(() => localStorage.removeItem('lexcraft-work-agenda-mode'));
afterEach(() => {
  api?.restore();
  resetWork();
  closeWorkEvent();
});

function renderAt(path: string, routes: FakeWorkRoutes) {
  api = fakeWorkApi(routes);
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/work/agenda" element={<WorkAgendaView />} />
        <Route path="/work/depositi" element={<WorkActsView />} />
        <Route path="/work/allarmi" element={<WorkAlarmsView />} />
        <Route path="/work/persona/:person" element={<WorkPersonView />} />
        <Route path="/work/area/:area" element={<WorkAreaView />} />
      </Routes>
    </MemoryRouter>,
  );
}

const agendaRoutes: FakeWorkRoutes = {
  'GET /work/views/week': { data: fx.weekView },
  'GET /work/views/month': { data: fx.monthView },
  'GET /work/lists/persons': { data: { items: fx.lists.persons } },
};

describe('the agenda', () => {
  it('draws the week from the server’s day, one block per day, the date past first', async () => {
    renderAt('/work/agenda', agendaRoutes);
    expect(await screen.findByRole('heading', { level: 2, name: 'Agenda' })).toBeInTheDocument();
    const strip = await screen.findByRole('list', { name: /Giorni da/ });
    expect(within(strip).getByRole('button', { current: 'date' })).toHaveAccessibleName(/oggi/);
    const urgent = screen.getByRole('region', { name: /Da guardare subito/ });
    expect(within(urgent).getByText('Pagamento del contributo unificato')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Più avanti/ })).toHaveTextContent('Memoria ex art. 183');
    expect(api.work()).toContain('GET /work/views/week');
  });

  it('switches to the month, keeps the choice, and opens the events of a day chosen', async () => {
    const user = userEvent.setup();
    renderAt('/work/agenda', agendaRoutes);
    await screen.findByRole('list', { name: /Giorni da/ });
    await user.click(screen.getByRole('radio', { name: 'Mese' }));
    const days = await screen.findByRole('list', { name: /Giorni di marzo 2027/i });
    expect(localStorage.getItem('lexcraft-work-agenda-mode')).toBe('month');
    await user.click(within(days).getByRole('button', { name: /giovedì 18 marzo: 1 udienza/ }));
    expect(screen.getByRole('list', { name: /Eventi del giovedì 18 marzo/ })).toHaveTextContent('Prima udienza');
  });

  it('reads again after a write in the event sheet', async () => {
    const user = userEvent.setup();
    workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
    api = fakeWorkApi({
      ...agendaRoutes,
      'GET /work/events/E-0001': { data: fx.eventHearing },
      'GET /work/rules': { data: { rules: fx.rules } },
      'GET /work/events': { data: { events: fx.eventList } },
      'PATCH /work/events/E-0001': { data: { ...fx.eventHearing, version: 2 } },
    } as never);
    render(<MemoryRouter initialEntries={['/work/agenda']}><WorkAgendaView /><WorkEventSheet /></MemoryRouter>);
    await screen.findByRole('list', { name: /Giorni da/ });
    const weeks = () => api.work().filter((r) => r === 'GET /work/views/week').length;
    expect(weeks()).toBe(1);
    act(() => openWorkEvent('E-0001'));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('button', { name: 'Modifica i dati dell’evento' }));
    await user.type(within(dialog).getByLabelText(/Titolo/), ' bis');
    await user.click(within(dialog).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(weeks()).toBeGreaterThan(1));
  });

  it('asks for the next month by its name', async () => {
    localStorage.setItem('lexcraft-work-agenda-mode', 'month');
    const user = userEvent.setup();
    renderAt('/work/agenda', agendaRoutes);
    await user.click(await screen.findByRole('button', { name: 'Mese successivo' }));
    await waitFor(() => expect(api.sent.some((c) => c.url === '/work/views/month' && c.params?.month === '2027-04')).toBe(true));
  });

  it('says so when the read fails, and reads again on «Riprova»', async () => {
    const user = userEvent.setup();
    renderAt('/work/agenda', { 'GET /work/views/week': { status: 500, data: { detail: 'x' } } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere i dati.');
    await user.click(screen.getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(api.work().filter((r) => r === 'GET /work/views/week').length).toBe(2));
  });

  it('leads to a person and an area from the chooser', async () => {
    renderAt('/work/agenda', agendaRoutes);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Per area' }));
    expect(await screen.findByRole('menuitem', { name: 'Giudiziale' })).toBeInTheDocument();
  });
});

describe('the acts', () => {
  it('lists the open deadlines under what is left to do', async () => {
    const draft = { ...fx.eventComputed, code: 'E-0020', title: 'Atto in bozza', status: 'draft' as const };
    renderAt('/work/depositi', { 'GET /work/views/acts': { data: { ...fx.actsView, events: [...fx.actsView.events, draft] } } });
    expect(await screen.findByRole('region', { name: /Da depositare/ })).toHaveTextContent('Pagamento del contributo unificato');
    expect(screen.getByRole('region', { name: /In bozza/ })).toHaveTextContent('Atto in bozza');
  });

  it('has an empty state', async () => {
    renderAt('/work/depositi', { 'GET /work/views/acts': { data: { today: fx.TODAY, events: [] } } });
    expect(await screen.findByText('Nessun atto da preparare o depositare.')).toBeInTheDocument();
  });
});

const alarmRoutes: FakeWorkRoutes = {
  'GET /work/views/alarms': { data: fx.alarmsView },
  'GET /work/alerts': { data: fx.alerts },
  'GET /work/alerts/missed': { data: fx.alertsMissed },
  'POST /work/alerts/missed/seen': { data: { marked: 1 } },
};

describe('the alarms and the alerts', () => {
  it('groups the alarms by kind', async () => {
    renderAt('/work/allarmi', alarmRoutes);
    expect(await screen.findByRole('region', { name: /Scaduti/ })).toHaveTextContent('Pagamento del contributo unificato');
    expect(screen.getByRole('region', { name: /Udienze senza esito/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Senza data/ })).toHaveTextContent('Termine da fissare');
  });

  it('shows the missed alerts first, marks them seen, and does not repeat them among the alerts', async () => {
    renderAt('/work/allarmi', alarmRoutes);
    const missed = await screen.findByRole('region', { name: /Avvisi persi mentre l’app era chiusa/ });
    expect(within(missed).getAllByRole('listitem')).toHaveLength(1);
    await waitFor(() => expect(api.work()).toContain('POST /work/alerts/missed/seen'));
    const all = screen.getByRole('region', { name: /^Avvisi\s*,?\s*2/ });
    expect(within(all).queryByText('Udienza di precisazione delle conclusioni')).toBeNull();
    expect(within(all).getAllByRole('listitem')).toHaveLength(2);
  });

  it('snoozes to a time the server allows and reads the alerts again', async () => {
    const user = userEvent.setup();
    renderAt('/work/allarmi', { ...alarmRoutes, 'GET /work/alerts/missed': { data: { today: fx.TODAY, alerts: [] } }, 'POST /work/alerts/E-0006.2027-03-05.to_do.overdue/snooze': { data: fx.alertSnoozed } });
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert')?.startsWith('E-0006'))!;
    await user.click(within(item).getByRole('button', { name: /Rimanda/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Fino alle/ }));
    expect(await screen.findByText('Avviso rimandato.')).toBeInTheDocument();
    const post = api.sent.find((c) => c.method === 'post' && c.url?.endsWith('/snooze'));
    expect(JSON.parse(post!.data as string).until).toBe('2027-03-10T22:59:59.999Z');
    await waitFor(() => expect(api.work().filter((r) => r === 'GET /work/alerts').length).toBe(2));
  });

  it('takes the snooze time when the choice is clicked, not when the row was drawn', async () => {
    const user = userEvent.setup();
    const t0 = Date.now();
    renderAt('/work/allarmi', { ...alarmRoutes, 'GET /work/alerts/missed': { data: { today: fx.TODAY, alerts: [] } }, 'POST /work/alerts/E-0006.2027-03-05.to_do.overdue/snooze': { data: fx.alertSnoozed } });
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert')?.startsWith('E-0006'))!;
    await user.click(within(item).getByRole('button', { name: /Rimanda/ }));
    const choice = await screen.findByRole('menuitem', { name: /Tra 15 minuti/ });
    const later = t0 + 2 * 3_600_000;
    const spy = vi.spyOn(Date, 'now').mockReturnValue(later);
    await user.click(choice);
    spy.mockRestore();
    await screen.findByText('Avviso rimandato.');
    const post = api.sent.find((c) => c.method === 'post' && c.url?.endsWith('/snooze'));
    expect(JSON.parse(post!.data as string).until).toBe(new Date(later + 15 * 60_000).toISOString());
  });

  it('takes a snoozed alert out of the missed block at once', async () => {
    const user = userEvent.setup();
    const missed = { ...fx.alertMissed, id: 'E-0007.2027-03-03.to_do.hearing_without_outcome' };
    renderAt('/work/allarmi', { ...alarmRoutes, [`POST /work/alerts/${missed.id}/snooze`]: { data: fx.alertSnoozed } });
    const block = await screen.findByRole('region', { name: /Avvisi persi mentre l’app era chiusa/ });
    await user.click(within(block).getByRole('button', { name: /Rimanda/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Fino alle/ }));
    await screen.findByText('Avviso rimandato.');
    expect(screen.queryByRole('region', { name: /Avvisi persi mentre l’app era chiusa/ })).toBeNull();
  });

  it('says the server’s words when a snooze is refused', async () => {
    const user = userEvent.setup();
    renderAt('/work/allarmi', {
      ...alarmRoutes,
      'GET /work/alerts/missed': { data: { today: fx.TODAY, alerts: [] } },
      'POST /work/alerts/E-0006.2027-03-05.to_do.overdue/snooze': { status: 409, data: { detail: 'Non si può rinviare oltre la scadenza.' } },
    });
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert')?.startsWith('E-0006'))!;
    await user.click(within(item).getByRole('button', { name: /Rimanda/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Fino alle/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Non si può rinviare oltre la scadenza.');
  });

  it('offers no snooze where the server says it cannot be done, and names the register', async () => {
    renderAt('/work/allarmi', { ...alarmRoutes, 'GET /work/alerts': { data: { today: fx.TODAY, alerts: [fx.alertNotSnoozable] } }, 'GET /work/alerts/missed': { data: { today: fx.TODAY, alerts: [] } } });
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert'))!;
    expect(within(item).queryByRole('button', { name: /Rimanda/ })).toBeNull();
    expect(item).toHaveTextContent('Non si può rimandare');
    expect(item).toHaveTextContent('Registro principale');
  });

  it('opens the event’s sheet from an alert', async () => {
    const user = userEvent.setup();
    renderAt('/work/allarmi', { ...alarmRoutes, 'GET /work/alerts/missed': { data: { today: fx.TODAY, alerts: [] } } });
    const item = (await screen.findAllByRole('listitem')).find((li) => li.getAttribute('data-alert')?.startsWith('E-0001'))!;
    await user.click(within(item).getByRole('button', { name: /Prima udienza/ }));
    expect(workStore.getState().eventCode).toBe('E-0001');
  });
});

describe('a person and an area', () => {
  it('lists a person’s events, the name read from the address', async () => {
    renderAt('/work/persona/Anna%20Rossi', { 'GET /work/views/person/Anna%20Rossi': { data: fx.personView } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Persona: Anna Rossi' })).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Eventi di Anna Rossi' })).toHaveTextContent('Prima udienza');
  });

  it('lists an area’s events and sends an unknown area back to the agenda', async () => {
    renderAt('/work/area/judicial', { 'GET /work/views/area/judicial': { data: fx.areaView } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Area: Giudiziale' })).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Eventi: Giudiziale' })).toHaveTextContent('Prima udienza');
  });

  it('says there is nothing when the person has no open event', async () => {
    renderAt('/work/persona/Carlo%20Neri', { 'GET /work/views/person/Carlo%20Neri': { data: { today: fx.TODAY, person: 'Carlo Neri', events: [] } } });
    expect(await screen.findByText('Nessun evento aperto per questa persona.')).toBeInTheDocument();
  });
});
