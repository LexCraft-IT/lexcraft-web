import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { WorkPracticePage } from './WorkPracticePage';
import { notificationStore, undoNotification } from '../../ui/notifications/notifications';
import { closeWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;

beforeEach(() => {
  resetWork();
  workStore.setState({ gate: { state: 'present', status: fx.status }, classes: fx.classes });
});
afterEach(() => {
  api?.restore();
  closeWorkEvent();
});

const routes = {
  'GET /work/views/practice/P-001': { data: fx.practiceCard },
  'GET /work/diary': { data: { entries: fx.diary } },
  'GET /work/lists/persons': { data: { items: fx.lists.persons } },
  'GET /work/rules': { data: { rules: fx.rules } },
};
const reads = () => api.work().filter((r) => r === 'GET /work/views/practice/P-001').length;
const body = (method: string, url: string) => JSON.parse(api.sent.find((c) => c.method === method.toLowerCase() && c.url === url)?.data as string);

function renderCard(scheda = '') {
  render(
    <MemoryRouter initialEntries={[`/work/registro/P-001${scheda}`]}>
      <Routes>
        <Route path="/work/registro" element={<p>il registro</p>} />
        <Route path="/work/registro/:code" element={<WorkPracticePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('WorkPracticePage', () => {
  it('shows the header, the proceeding with its events, the next event and the diary', async () => {
    api = fakeWorkApi(routes);
    renderCard();
    await screen.findByRole('button', { name: 'Modifica i dati della pratica' });
    // The alarm is about another event: it must not read as the next event's state.
    expect(screen.getByText('Un evento è scaduto da 5 giorni')).toBeInTheDocument();
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent('P-001');
    expect(heading).toHaveTextContent('Società Alfa Esempio S.r.l.');
    await waitFor(() => expect(heading).toHaveFocus());
    // The client is a personal field: the mark is there.
    expect(within(heading).getByText('dato personale')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /18\/03\/2027 · Prima udienza/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Procedimenti' }));
    const proceeding = await screen.findByRole('region', { name: /P-001-A/ });
    expect(within(proceeding).getAllByRole('listitem').map((li) => li.getAttribute('data-event'))).toEqual(['E-0006', 'E-0001', 'E-0002', 'E-0003']);
    await userEvent.click(screen.getByRole('tab', { name: 'Diario' }));
    expect(await screen.findByText('Telefonata con il cliente: conferma la strategia.')).toBeInTheDocument();
  });

  it('says a practice is not found on a 404 and offers the way back', async () => {
    api = fakeWorkApi({ ...routes, 'GET /work/views/practice/P-001': { status: 404, data: { detail: 'Pratica non trovata.' } } });
    renderCard();
    expect(await screen.findByRole('heading', { name: 'Pratica non trovata' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Registro' })).toHaveAttribute('href', '/work/registro');
  });

  it('edits the practice where it stands and sends only the changed field with the version read', async () => {
    api = fakeWorkApi({ ...routes, 'PATCH /work/practices/P-001': { data: { ...fx.practiceActive, version: 4 } } });
    renderCard();
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica i dati della pratica' }));
    const client = screen.getByLabelText(/Cliente/);
    expect(client).toHaveFocus();
    await userEvent.clear(client);
    await userEvent.type(client, 'Epsilon Esempio');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/practices/P-001')).toEqual({ client: 'Epsilon Esempio', version: 3 }));
    // A write reads the card again.
    await waitFor(() => expect(reads()).toBeGreaterThan(1));
  });

  it('says a stale version in the server\'s words, reads again and keeps the form open', async () => {
    api = fakeWorkApi({ ...routes, 'PATCH /work/practices/P-001': { status: 409, data: { error: 'version_conflict', detail: 'La scheda è stata modificata da un’altra sessione: ricaricarla.' } } });
    renderCard();
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica i dati della pratica' }));
    await userEvent.type(screen.getByLabelText(/Controparte/), ' bis');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText(/modificata da un’altra sessione/)).toHaveAttribute('role', 'alert');
    await waitFor(() => expect(reads()).toBeGreaterThan(1));
    expect(screen.getByRole('button', { name: 'Salva' })).toBeInTheDocument();
  });

  it('keeps the events already past out of «Prossimi eventi»', async () => {
    api = fakeWorkApi(routes);
    renderCard();
    const look = await screen.findByRole('region', { name: 'Da guardare subito' });
    expect(within(look).getAllByRole('listitem').map((li) => li.getAttribute('data-event'))).toEqual(['E-0006']);
    const next = screen.getByRole('region', { name: 'Prossimi eventi' });
    expect(within(next).queryByText(/Pagamento del contributo unificato/)).toBeNull();
    expect(within(next).getAllByRole('listitem').length).toBeGreaterThan(0);
  });

  it('moves the practice to the trash and goes back to the register', async () => {
    api = fakeWorkApi({ ...routes, 'DELETE /work/practices/P-001': { data: { code: 'P-001', version: 4 } } });
    renderCard();
    await userEvent.click(await screen.findByRole('button', { name: 'Altre azioni sulla pratica' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sposta nel cestino' }));
    expect(await screen.findByText('il registro')).toBeInTheDocument();
    const del = api.sent.find((c) => c.method === 'delete');
    expect(del?.params).toEqual({ version: 3 });
    // «Annulla» restores it with the version the server gave back, and the toast says no title.
    const toast = notificationStore.getState().entries.find((entry) => entry.undoable);
    expect(toast?.message).toBe('Pratica spostata nel cestino');
    api.restore();
    api = fakeWorkApi({ ...routes, 'POST /work/practices/P-001/restore': { data: { ...fx.practiceActive, version: 5 } } });
    await undoNotification(toast!.id);
    expect(body('POST', '/work/practices/P-001/restore')).toEqual({ version: 4 });
  });

  it('edits a proceeding with its own version', async () => {
    api = fakeWorkApi({ ...routes, 'PATCH /work/proceedings/P-001-A': { data: { ...fx.proceedingCivil, version: 3 } } });
    renderCard('?scheda=procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica i dati di P-001-A' }));
    const docket = screen.getByLabelText(/R\.G\./);
    await userEvent.clear(docket);
    await userEvent.type(docket, '999/2027');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/proceedings/P-001-A')).toEqual({ docketNumber: '999/2027', version: 2 }));
  });

  it('adds a proceeding', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/proceedings': { status: 201, data: fx.proceedingCivil } });
    renderCard('?scheda=procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo procedimento' }));
    const form = screen.getByRole('form', { name: 'Nuovo procedimento' });
    await userEvent.type(within(form).getByLabelText('Tipo'), 'Mediazione');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('POST', '/work/proceedings')).toEqual({ practice: 'P-001', type: 'Mediazione' }));
  });

  it('previews from the starting event\'s receipt time and channel, as the server computes', async () => {
    const pec = { ...fx.eventHearing, channel: 'pec' as const, receivedAtTime: '21:30' };
    api = fakeWorkApi({
      ...routes,
      'GET /work/views/practice/P-001': { data: { ...fx.practiceCard, events: [pec] } },
      'GET /work/rules/MEM183-1/preview': { data: fx.rulePreview },
    });
    renderCard('?scheda=procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo evento in P-001-A' }));
    const form = screen.getByRole('form', { name: 'Nuovo evento in P-001-A' });
    await userEvent.click(within(form).getByLabelText('Calcolata da un altro evento'));
    await userEvent.selectOptions(within(form).getByLabelText('Evento di partenza'), 'E-0001');
    await userEvent.selectOptions((await within(form).findByRole('option', { name: /MEM183-1/ })).closest('select') as HTMLSelectElement, 'MEM183-1');
    await within(form).findByText('17/04/2027');
    expect(api.sent.find((c) => c.url === '/work/rules/MEM183-1/preview')?.params).toMatchObject({ origin: '2027-03-18', time: '21:30', pec: 'true' });
  });

  it('adds an event by a rule: shows the date the rule would give before saving, and says the rule is not validated', async () => {
    api = fakeWorkApi({
      ...routes,
      'GET /work/rules/MEM183-2/preview': { data: { ok: true, day: '2027-04-27', marks: [{ code: 'saturday-moved', text: 'La data si è spostata per un sabato: verificare la regola' }, { code: 'rule-unvalidated', text: 'Regola non convalidata' }] } },
      'POST /work/events': { status: 201, data: fx.eventUnvalidatedRule },
    });
    renderCard('?scheda=procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo evento in P-001-A' }));
    const form = screen.getByRole('form', { name: 'Nuovo evento in P-001-A' });
    await userEvent.type(within(form).getByLabelText('Titolo'), 'Memoria di replica');
    await userEvent.click(within(form).getByLabelText('Calcolata da un altro evento'));
    await userEvent.selectOptions(within(form).getByLabelText('Evento di partenza'), 'E-0001');
    await userEvent.selectOptions(await within(form).findByRole('option', { name: /MEM183-2/ }).then((o) => o.closest('select') as HTMLSelectElement), 'MEM183-2');
    expect(await within(form).findByText('27/04/2027')).toBeInTheDocument();
    expect(within(form).getByText(/La data si è spostata per un sabato/)).toBeInTheDocument();
    expect(within(form).getByText('Regola non convalidata: la data è indicativa.')).toBeInTheDocument();
    // Nothing was saved yet.
    expect(api.work().some((r) => r === 'POST /work/events')).toBe(false);
    const preview = api.sent.find((c) => c.url === '/work/rules/MEM183-2/preview');
    expect(preview?.params).toMatchObject({ origin: '2027-03-18', suspension: 'yes', court: 'Tribunale di Esempiopoli' });
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('POST', '/work/events')).toEqual({ proceeding: 'P-001-A', title: 'Memoria di replica', type: 'hearing', origin: 'E-0001', rule: 'MEM183-2' }));
  });

  it('adds an event with a date written by hand', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/events': { status: 201, data: fx.eventHearing } });
    renderCard('?scheda=procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo evento in P-001-A' }));
    const form = screen.getByRole('form', { name: 'Nuovo evento in P-001-A' });
    await userEvent.type(within(form).getByLabelText('Titolo'), 'Udienza di prova');
    await userEvent.type(within(form).getByLabelText('Giorno'), '2027-05-10');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('POST', '/work/events')).toEqual({ proceeding: 'P-001-A', title: 'Udienza di prova', type: 'hearing', date: '2027-05-10' }));
  });

  it('adds a note to the diary', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/diary': { status: 201, data: fx.diary[0] } });
    renderCard('?scheda=diario');
    await userEvent.type(await screen.findByLabelText('Testo della voce'), 'Sentito il cliente.');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }));
    await waitFor(() => expect(body('POST', '/work/diary')).toEqual({ practice: 'P-001', text: 'Sentito il cliente.', kind: 'note' }));
  });
});
