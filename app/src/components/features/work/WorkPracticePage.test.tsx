import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { WorkPracticePage, WorkPracticeSection, WorkPracticeStatus } from './WorkPracticePage';
import { useDossierWork } from './useDossierWork';
import type { WorkSection } from './workLabels';
import { closeWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

/** What `POST /work/impegni` answers for the task of an event (the wire's snake_case). */
const impegnoTask = { id: 'task-1', title: 'Impegno', description: null, priority: 1, labels: [], position: 0, parent_id: null, dossier_id: null, dossier_item_id: null, planned_date: null, planned_time: null, due_date: null, due_time: null, recurrence: null, recurrence_from: 'pianificata', origin: 'lavoro', completed_at: null, deleted_at: null, created_at: '2027-01-01T00:00:00Z', updated_at: '2027-01-01T00:00:00Z', work_event_id: 'event-1', is_event_task: true };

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
  'GET /work/practices': { data: { practices: fx.practiceList } },
  'GET /work/practices/P-001': { data: fx.practiceActive },
  'GET /work/views/practice/P-001': { data: fx.practiceCard },
  'GET /work/diary': { data: { entries: fx.diary } },
  'GET /work/lists/persons': { data: { items: fx.lists.persons } },
  'GET /work/rules': { data: { rules: fx.rules } },
};
const reads = () => api.work().filter((r) => r === 'GET /work/views/practice/P-001').length;
const body = (method: string, url: string) => JSON.parse(api.sent.find((c) => c.method === method.toLowerCase() && c.url === url)?.data as string);

// What the dossier's page does with the practice: finds it by its dossier, then draws the status and one section.
function Sections({ section }: { section: WorkSection }) {
  const { card } = useDossierWork(fx.practiceActive.dossierId);
  return card ? <><WorkPracticeStatus card={card} /><WorkPracticeSection card={card} section={section} /></> : null;
}
function renderCard(section: WorkSection = 'quadro') {
  render(<MemoryRouter><Sections section={section} /></MemoryRouter>);
}

function Where() {
  const { pathname, search } = useLocation();
  return <p>{`${pathname}${search}`}</p>;
}
function renderAddress(address: string) {
  render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="/work/registro/:code" element={<WorkPracticePage />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('WorkPracticePage', () => {
  it('leads the old address to the dossier\'s page, on Work\'s «Quadro», replacing the entry', async () => {
    api = fakeWorkApi(routes);
    renderAddress('/work/registro/P-001');
    expect(await screen.findByText('/pratiche?dossier=dos-0001&vista=quadro')).toBeInTheDocument();
  });

  it('keeps the section the old address named: «scheda=attivita» is now «Compiti»', async () => {
    api = fakeWorkApi(routes);
    renderAddress('/work/registro/P-001?scheda=procedimenti');
    expect(await screen.findByText('/pratiche?dossier=dos-0001&vista=procedimenti')).toBeInTheDocument();
    api.restore();
    api = fakeWorkApi(routes);
    renderAddress('/work/registro/P-001?scheda=attivita');
    expect(await screen.findByText('/pratiche?dossier=dos-0001&vista=compiti')).toBeInTheDocument();
  });

  it('shows the status, the proceeding with its events, the next event and the diary', async () => {
    api = fakeWorkApi(routes);
    renderCard();
    await screen.findByRole('button', { name: 'Modifica i dati della pratica' });
    // The alarm is about another event: it must not read as the next event's state.
    expect(screen.getByText('Un evento è scaduto da 5 giorni')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /18\/03\/2027 · Prima udienza/ })).toBeInTheDocument();
  });

  it('shows the proceeding with its events', async () => {
    api = fakeWorkApi(routes);
    renderCard('procedimenti');
    const proceeding = await screen.findByRole('region', { name: /P-001-A/ });
    expect(within(proceeding).getAllByRole('listitem').map((li) => li.getAttribute('data-event'))).toEqual(['E-0006', 'E-0001', 'E-0002', 'E-0003']);
  });

  it('shows the diary', async () => {
    api = fakeWorkApi(routes);
    renderCard('diario');
    expect(await screen.findByText('Telefonata con il cliente: conferma la strategia.')).toBeInTheDocument();
  });

  it('says a practice is not found on a 404 and offers the way back', async () => {
    api = fakeWorkApi({ ...routes, 'GET /work/practices/P-001': { status: 404, data: { detail: 'Pratica non trovata.' } } });
    renderAddress('/work/registro/P-001');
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

  it('edits a proceeding with its own version', async () => {
    api = fakeWorkApi({ ...routes, 'PATCH /work/proceedings/P-001-A': { data: { ...fx.proceedingCivil, version: 3 } } });
    renderCard('procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica i dati di P-001-A' }));
    const docket = screen.getByLabelText(/R\.G\./);
    await userEvent.clear(docket);
    await userEvent.type(docket, '999/2027');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/proceedings/P-001-A')).toEqual({ docketNumber: '999/2027', version: 2 }));
  });

  it('adds a proceeding', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/proceedings': { status: 201, data: fx.proceedingCivil } });
    renderCard('procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo procedimento' }));
    const form = screen.getByRole('form', { name: 'Nuovo procedimento' });
    await userEvent.type(within(form).getByLabelText('Tipo'), 'Mediazione');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('POST', '/work/proceedings')).toEqual({ practice: 'P-001', type: 'Mediazione' }));
  });

  // The one entry of the Quadro: the kind a segment, the practice this one, the proceeding its only one.
  const entry = routes2();
  function routes2() {
    return { ...routes, 'GET /work/proceedings': { data: { proceedings: [fx.proceedingCivil] } }, 'GET /work/events': { data: { events: fx.eventList } } };
  }
  const openEntry = async (kind: string) => {
    await userEvent.click(await screen.findByRole('radio', { name: kind }));
    return screen.getByRole('combobox', { name: 'Nuovo impegno' });
  };

  it('previews from the starting event\'s receipt time and channel, as the server computes', async () => {
    const pec = { ...fx.eventHearing, channel: 'pec' as const, receivedAtTime: '21:30' };
    api = fakeWorkApi({
      ...entry,
      'GET /work/views/practice/P-001': { data: { ...fx.practiceCard, events: [pec] } },
      'GET /work/events': { data: { events: [pec] } },
      'GET /work/rules/MEM183-1/preview': { data: fx.rulePreview },
    });
    renderCard('quadro');
    await openEntry('Termine');
    await userEvent.click(await screen.findByLabelText('Calcolata da un altro evento'));
    await userEvent.selectOptions(await screen.findByLabelText('Evento di partenza'), 'E-0001');
    await userEvent.selectOptions((await screen.findByRole('option', { name: /MEM183-1/ })).closest('select') as HTMLSelectElement, 'MEM183-1');
    await screen.findByText('17/04/2027');
    expect(api.sent.find((c) => c.url === '/work/rules/MEM183-1/preview')?.params).toMatchObject({ origin: '2027-03-18', time: '21:30', pec: 'true' });
  });

  it('adds a term by a rule: shows the date the rule would give before saving, and says the rule is not validated', async () => {
    api = fakeWorkApi({
      ...entry,
      'GET /work/rules/MEM183-2/preview': { data: { ok: true, day: '2027-04-27', marks: [{ code: 'saturday-moved', text: 'La data si è spostata per un sabato: verificare la regola' }, { code: 'rule-unvalidated', text: 'Regola non convalidata' }] } },
      'POST /work/impegni': { status: 201, data: { task: impegnoTask, event: fx.eventUnvalidatedRule } },
    });
    renderCard('quadro');
    const title = await openEntry('Termine');
    await userEvent.type(title, 'Memoria di replica');
    await userEvent.click(await screen.findByLabelText('Calcolata da un altro evento'));
    await userEvent.selectOptions(await screen.findByLabelText('Evento di partenza'), 'E-0001');
    await userEvent.selectOptions(await screen.findByRole('option', { name: /MEM183-2/ }).then((o) => o.closest('select') as HTMLSelectElement), 'MEM183-2');
    expect(await screen.findByText(/La regola darebbe il/)).toHaveTextContent('27/04/2027');
    expect(screen.getAllByText(/La data si è spostata per un sabato/).length).toBeGreaterThan(0);
    expect(screen.getByText('Regola non convalidata: la data è indicativa.')).toBeInTheDocument();
    // Nothing was saved yet.
    expect(api.work().some((r) => r === 'POST /work/impegni')).toBe(false);
    const preview = api.sent.find((c) => c.url === '/work/rules/MEM183-2/preview');
    expect(preview?.params).toMatchObject({ origin: '2027-03-18', suspension: 'yes', court: 'Tribunale di Esempiopoli' });
    await userEvent.type(title, '{Enter}');
    await waitFor(() => expect(body('POST', '/work/impegni')).toEqual({ kind: 'deadline', title: 'Memoria di replica', practice: 'P-001', proceeding: 'P-001-A', priority: 4, event: { origin: 'E-0001', rule: 'MEM183-2' } }));
  });

  it('adds a hearing with a date written by hand, at P1, with Enter', async () => {
    api = fakeWorkApi({ ...entry, 'POST /work/impegni': { status: 201, data: { task: impegnoTask, event: fx.eventHearing } } });
    renderCard('quadro');
    const title = await openEntry('Udienza');
    await userEvent.type(title, 'Udienza di prova');
    await userEvent.type(await screen.findByLabelText('Giorno'), '2027-05-10');
    await userEvent.type(title, '{Enter}');
    await waitFor(() => expect(body('POST', '/work/impegni')).toEqual({ kind: 'hearing', title: 'Udienza di prova', practice: 'P-001', proceeding: 'P-001-A', priority: 1, event: { date: '2027-05-10' } }));
  });

  it('says what is missing and does not save, with no window opening', async () => {
    api = fakeWorkApi({ ...entry, 'POST /work/impegni': { status: 201, data: { task: impegnoTask, event: fx.eventHearing } } });
    renderCard('quadro');
    const title = await openEntry('Termine');
    await userEvent.type(title, 'Deposito{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Scrivi il giorno');
    expect(api.work().some((r) => r === 'POST /work/impegni')).toBe(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('adds a note to the diary', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/diary': { status: 201, data: fx.diary[0] } });
    renderCard('diario');
    await userEvent.type(await screen.findByLabelText('Testo della voce'), 'Sentito il cliente.');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }));
    await waitFor(() => expect(body('POST', '/work/diary')).toEqual({ practice: 'P-001', text: 'Sentito il cliente.', kind: 'note' }));
  });
});
