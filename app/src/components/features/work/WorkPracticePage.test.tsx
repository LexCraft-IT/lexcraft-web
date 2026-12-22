import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { WorkPracticePage, WorkPracticeSection } from './WorkPracticePage';
import { PracticeHead } from './PracticeHead';
import { practiceAccounts } from './__fixtures__/addebiti';
import { useDossierWork } from './useDossierWork';
import type { WorkSection } from './workLabels';
import { closeWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';
import { plannerStore } from '../planner/plannerStore';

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
  'GET /work/members': { data: { members: fx.members } },
  'GET /work/rules': { data: { rules: fx.rules } },
  // What the head and the Quadro read beside the card.
  'GET /work/practices/P-001/parties': { data: fx.parties },
  'GET /work/practices/P-001/accounts': { data: practiceAccounts },
  'GET /work/documents': { data: { documents: [], nextCursor: null } },
};
const reads = () => api.work().filter((r) => r === 'GET /work/views/practice/P-001').length;
const body = (method: string, url: string) => JSON.parse(api.sent.find((c) => c.method === method.toLowerCase() && c.url === url)?.data as string);

// What the dossier's page does with the practice: finds it by its dossier, then draws its head and one section.
function Sections({ section }: { section: WorkSection | 'diario' }) {
  const { card } = useDossierWork(fx.practiceActive.dossierId);
  return card ? <><PracticeHead card={card} /><WorkPracticeSection card={card} section={section} /></> : null;
}
function renderCard(section: WorkSection | 'diario' = 'quadro') {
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

  it('keeps the section the old address named: «scheda=attivita» is now «Quadro», where the tasks are (W2)', async () => {
    api = fakeWorkApi(routes);
    renderAddress('/work/registro/P-001?scheda=procedimenti');
    expect(await screen.findByText('/pratiche?dossier=dos-0001&vista=procedimenti')).toBeInTheDocument();
    api.restore();
    api = fakeWorkApi(routes);
    renderAddress('/work/registro/P-001?scheda=attivita');
    expect(await screen.findByText('/pratiche?dossier=dos-0001&vista=quadro')).toBeInTheDocument();
  });

  it('shows the head with the next term — the expired one, said once — over the Quadro', async () => {
    api = fakeWorkApi(routes);
    renderCard();
    await screen.findByRole('button', { name: 'Modifica i dati della pratica' });
    const head = screen.getByLabelText('La pratica in breve');
    // The earliest open event is the payment that expired five days ago: the head says it, and no alarm says it twice.
    expect(within(head).getByRole('button', { name: 'Pagamento del contributo unificato, ven 5 mar' })).toBeInTheDocument();
    expect(within(head).getByText('scaduto da 5 giorni')).toBeInTheDocument();
    expect(screen.queryByText(/Un evento è scaduto/)).toBeNull();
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
    // Who is responsible is a member of the firm, chosen, never typed.
    const responsible = screen.getByLabelText(/Responsabile/);
    expect(responsible).toHaveFocus();
    await within(responsible).findByRole('option', { name: 'Carlo Neri' });
    await userEvent.selectOptions(responsible, fx.memberCarlo.id);
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/practices/P-001')).toEqual({ responsibleMemberId: fx.memberCarlo.id, version: 3 }));
    // A write reads the card again.
    await waitFor(() => expect(reads()).toBeGreaterThan(1));
  });

  it('writes the practice’s hourly rate in euros, sent in cents', async () => {
    api = fakeWorkApi({ ...routes, 'PATCH /work/practices/P-001': { data: { ...fx.practiceActive, version: 4 } } });
    renderCard();
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica i dati della pratica' }));
    await userEvent.type(screen.getByLabelText(/Tariffa oraria/), '150,50');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('PATCH', '/work/practices/P-001')).toEqual({ hourlyRateCents: 15050, version: 3 }));
  });

  it('says a stale version in the server\'s words, reads again and keeps the form open', async () => {
    api = fakeWorkApi({ ...routes, 'PATCH /work/practices/P-001': { status: 409, data: { error: 'version_conflict', detail: 'La scheda è stata modificata da un’altra sessione: ricaricarla.' } } });
    renderCard();
    await userEvent.click(await screen.findByRole('button', { name: 'Modifica i dati della pratica' }));
    await userEvent.type(screen.getByLabelText(/^Note/), ' bis');
    await userEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(await screen.findByText(/modificata da un’altra sessione/)).toHaveAttribute('role', 'alert');
    await waitFor(() => expect(reads()).toBeGreaterThan(1));
    expect(screen.getByRole('button', { name: 'Salva' })).toBeInTheDocument();
  });

  it('the Quadro lists the practice\'s terms and hearings by day, the expired one where its day puts it (W12)', async () => {
    api = fakeWorkApi(routes);
    renderCard();
    const terms = await screen.findByRole('region', { name: 'Termini e udienze' });
    const rows = within(terms).getAllByRole('listitem');
    expect(rows.map((li) => li.getAttribute('data-event'))).toEqual(['E-0006', 'E-0001', 'E-0002', 'E-0003']);
    expect(within(rows[0]).getByText('scaduto da 5 giorni')).toHaveAttribute('data-term', 'overdue');
    // A hearing says its time under its day; a term a rule computed says the rule's norm, an unvalidated rule says so.
    expect(rows[1]).toHaveTextContent('gio 18 marore 9:30');
    expect(await within(rows[2]).findByText('Esempio normativo')).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent('perentorio');
    expect(rows[3]).toHaveTextContent('regola non convalidata');
    // The practice is not named on its own page.
    expect(within(terms).queryByRole('link')).toBeNull();
    expect(rows[3]).toHaveTextContent('La data si è spostata per un sabato');
    // Its words open the event's sheet.
    await userEvent.click(within(rows[1]).getByRole('button', { name: 'Prima udienza' }));
    expect(workStore.getState().eventCode).toBe('E-0001');
  });

  it('the Quadro keeps the latest closed events in sight, struck through with «fatto», and says where the older ones are', async () => {
    const closed = (code: string, day: string | null) => ({ ...fx.eventFiled, code, date: day, effectiveDate: day, doneDate: day });
    // Four closed with a day and one closed with none, which is never one of the latest.
    api = fakeWorkApi({ ...routes, 'GET /work/views/practice/P-001': { data: { ...fx.practiceCard, events: [closed('E-0100', null), closed('E-0101', '2027-01-10'), closed('E-0102', '2027-01-20'), closed('E-0103', '2027-02-01'), closed('E-0104', '2027-02-10'), fx.eventHearing] } } });
    renderCard();
    const terms = await screen.findByRole('region', { name: 'Termini e udienze' });
    expect(within(terms).getAllByRole('listitem').map((li) => li.getAttribute('data-event'))).toEqual(['E-0102', 'E-0103', 'E-0104', 'E-0001']);
    expect(within(terms).getAllByText('fatto')).toHaveLength(3);
    // How it was closed is said when it is not plainly «done».
    expect(within(terms).getAllByText('depositato')).toHaveLength(3);
    expect(within(terms).getByText('Altri 2 eventi chiusi sono in «Procedimenti».')).toBeInTheDocument();
  });

  it('the Quadro has the parties, the latest documents and the accounts in a sentence, each leading to its tab', async () => {
    const document = { id: 'd-1', version: 1, practice: { code: 'P-001' }, proceeding: null, event: null, name: 'Memoria.docx', folder: '', type: 'word' as const, date: '2027-03-08', currentVersion: 2, size: 1000, hasFile: true, preview: null, createdAt: '2027-03-08T10:00:00.000Z', updatedAt: '2027-03-08T10:00:00.000Z' };
    api = fakeWorkApi({ ...routes, 'GET /work/documents': { data: { documents: [document], nextCursor: null } } });
    const onSection = vi.fn();
    function Quadro() {
      const { card } = useDossierWork(fx.practiceActive.dossierId);
      return card ? <WorkPracticeSection card={card} section="quadro" onSection={onSection} tasks={<p>I compiti del dossier</p>} /> : null;
    }
    render(<MemoryRouter><Quadro /></MemoryRouter>);
    expect(await screen.findByRole('list', { name: 'Parti della pratica' })).toBeInTheDocument();
    expect(screen.getByText('I compiti del dossier')).toBeInTheDocument();
    const documents = screen.getByRole('region', { name: 'Ultimi documenti' });
    expect(await within(documents).findByText('Memoria.docx')).toBeInTheDocument();
    expect(within(documents).getByText('versione 2 · 8 mar')).toBeInTheDocument();
    await userEvent.click(within(documents).getByRole('button', { name: 'Tutti i documenti' }));
    expect(onSection).toHaveBeenLastCalledWith('documenti');
    const accounts = screen.getByRole('region', { name: 'Tempo e spese' });
    await within(accounts).findByText(/registrate/);
    await userEvent.click(within(accounts).getByRole('button', { name: 'Contabilità' }));
    expect(onSection).toHaveBeenLastCalledWith('contabilita');
  });

  it('«Nuovo evento» opens the Agenda\'s window on an event, this practice already chosen', async () => {
    api = fakeWorkApi(routes);
    renderCard();
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo evento' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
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

  it('draws «Procedura concorsuale» on a «Concorsuale» proceeding, and only there', async () => {
    const bankrupt = { ...fx.proceedingCivil, type: 'Concorsuale' };
    api = fakeWorkApi({
      ...routes,
      'GET /work/views/practice/P-001': { data: { ...fx.practiceCard, proceedings: [bankrupt, { ...fx.proceedingClosed, practice: 'P-001' }] } },
      'GET /work/proceedings/P-001-A/insolvency': { data: { insolvency: null } },
      'GET /work/proceedings/P-002-A/insolvency': { data: { insolvency: null } },
    });
    renderCard('procedimenti');
    expect(await screen.findByRole('heading', { name: 'Procedura concorsuale' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Procedura concorsuale' })).toHaveLength(1);
    expect(await screen.findByRole('button', { name: 'Modifica i dati della procedura di P-001-A' })).toBeInTheDocument();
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

  it('previews from the starting event\'s receipt time and channel, as the server computes', async () => {
    const pec = { ...fx.eventHearing, channel: 'pec' as const, receivedAtTime: '21:30' };
    api = fakeWorkApi({
      ...routes,
      'GET /work/views/practice/P-001': { data: { ...fx.practiceCard, events: [pec] } },
      'GET /work/rules/MEM183-1/preview': { data: fx.rulePreview },
    });
    renderCard('procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo evento in P-001-A' }));
    const form = screen.getByRole('form', { name: 'Nuovo evento in P-001-A' });
    await userEvent.click(within(form).getByLabelText('Calcolata da un altro evento'));
    await userEvent.selectOptions(within(form).getByLabelText('Evento di partenza'), 'E-0001');
    await userEvent.selectOptions((await within(form).findByRole('option', { name: /^Memoria ex art. 183, sesto comma, n. 1/ })).closest('select') as HTMLSelectElement, 'MEM183-1');
    await within(form).findByText('17/04/2027');
    expect(api.sent.find((c) => c.url === '/work/rules/MEM183-1/preview')?.params).toMatchObject({ origin: '2027-03-18', time: '21:30', pec: 'true' });
  });

  it('adds an event by a rule: shows the date the rule would give before saving, and says the rule is not validated', async () => {
    api = fakeWorkApi({
      ...routes,
      'GET /work/rules/MEM183-2/preview': { data: { ok: true, day: '2027-04-27', marks: [{ code: 'saturday-moved', text: 'La data si è spostata per un sabato: verificare la regola' }, { code: 'rule-unvalidated', text: 'Regola non convalidata' }] } },
      'POST /work/events': { status: 201, data: fx.eventUnvalidatedRule },
    });
    renderCard('procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo evento in P-001-A' }));
    const form = screen.getByRole('form', { name: 'Nuovo evento in P-001-A' });
    await userEvent.type(within(form).getByLabelText('Titolo'), 'Memoria di replica');
    await userEvent.click(within(form).getByLabelText('Calcolata da un altro evento'));
    await userEvent.selectOptions(within(form).getByLabelText('Evento di partenza'), 'E-0001');
    await userEvent.selectOptions(await within(form).findByRole('option', { name: /^Memoria di replica: venti giorni dalla prima memoria. — Esempio normativo \(non convalidata\)$/ }).then((o) => o.closest('select') as HTMLSelectElement), 'MEM183-2');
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
    renderCard('procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo evento in P-001-A' }));
    const form = screen.getByRole('form', { name: 'Nuovo evento in P-001-A' });
    await userEvent.type(within(form).getByLabelText('Titolo'), 'Udienza di prova');
    await userEvent.type(within(form).getByLabelText('Giorno'), '2027-05-10');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('POST', '/work/events')).toEqual({ proceeding: 'P-001-A', title: 'Udienza di prova', type: 'hearing', date: '2027-05-10' }));
    // W11: the form closes and says so; the event's sheet does not open over the page on its own.
    await waitFor(() => expect(plannerStore.getState().notice?.message).toMatch(/^Evento aggiunto: /));
    expect(workStore.getState().eventCode).toBeNull();
    expect(screen.queryByRole('form', { name: 'Nuovo evento in P-001-A' })).toBeNull();
  });

  it('adds an event with no date: «Senza data» sends neither a day, an hour, an origin nor a rule', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/events': { status: 201, data: fx.eventNoDate } });
    renderCard('procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo evento in P-001-A' }));
    const form = screen.getByRole('form', { name: 'Nuovo evento in P-001-A' });
    await userEvent.type(within(form).getByLabelText('Titolo'), 'Termine da fissare');
    // A day and an hour typed before are not sent once «Senza data» is chosen.
    await userEvent.type(within(form).getByLabelText('Giorno'), '2027-05-10');
    await userEvent.click(within(form).getByLabelText('Senza data'));
    expect(within(form).queryByLabelText('Giorno')).toBeNull();
    expect(within(form).getByText(/resta tra gli avvisi/)).toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(body('POST', '/work/events')).toEqual({ proceeding: 'P-001-A', title: 'Termine da fissare', type: 'hearing' }));
    await waitFor(() => expect(plannerStore.getState().notice?.message).toMatch(/^Evento aggiunto: /));
  });

  it('still asks for the day when it is to be written by hand', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/events': { status: 201, data: fx.eventHearing } });
    renderCard('procedimenti');
    await userEvent.click(await screen.findByRole('button', { name: 'Nuovo evento in P-001-A' }));
    const form = screen.getByRole('form', { name: 'Nuovo evento in P-001-A' });
    await userEvent.type(within(form).getByLabelText('Titolo'), 'Udienza');
    await userEvent.click(within(form).getByRole('button', { name: 'Salva' }));
    expect(await within(form).findByText('Scrivi il giorno.')).toBeInTheDocument();
    expect(api.work().some((r) => r === 'POST /work/events')).toBe(false);
  });

  it('adds a note to the diary', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/diary': { status: 201, data: fx.diary[0] } });
    renderCard('diario');
    await userEvent.type(await screen.findByLabelText('Testo della voce'), 'Sentito il cliente.');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi al diario' }));
    await waitFor(() => expect(body('POST', '/work/diary')).toEqual({ practice: 'P-001', text: 'Sentito il cliente.', kind: 'note' }));
  });
});

