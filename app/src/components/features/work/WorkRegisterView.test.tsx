import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { appStore } from '../../../store/useAppStore';
import { WorkRegisterView } from './WorkRegisterView';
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
  'GET /work/events': { data: { events: fx.eventList } },
  'GET /work/members': { data: { members: fx.members } },
};

function renderView() {
  render(
    <MemoryRouter initialEntries={['/work/registro']}>
      <Routes>
        <Route path="/work/registro" element={<WorkRegisterView />} />
        <Route path="/pratiche" element={<p>scheda della pratica</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('WorkRegisterView', () => {
  it('lists a card per practice with its name, state and next event, never its code, and focuses the heading', async () => {
    api = fakeWorkApi(routes);
    renderView();
    const first = await screen.findByText('Società Alfa Esempio S.r.l.');
    const row = first.closest('li') as HTMLElement;
    expect(row).toHaveTextContent('Attiva');
    expect(screen.queryByText('P-001')).toBeNull();
    // The earliest open event not past: E-0005 (12/03) comes before E-0001 (18/03).
    await waitFor(() => expect(row).toHaveTextContent('12/03/2027'));
    expect(screen.getByRole('heading', { level: 2, name: 'Registro' })).toHaveFocus();
    expect(within(row).getByRole('link')).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=quadro');
    expect(screen.getByText('Gamma Immaginaria S.r.l.').closest('li')).toHaveTextContent('Chiusa');
  });

  it('names a practice by its dossier\'s title when the store has one', async () => {
    appStore.setState({ dossiers: [{ id: 'dos-0001', title: 'Alfa contro Beta' } as never] });
    api = fakeWorkApi(routes);
    renderView();
    const card = (await screen.findByText('Alfa contro Beta')).closest('li') as HTMLElement;
    // The client is still there, under the name.
    expect(card).toHaveTextContent('Società Alfa Esempio S.r.l.');
    appStore.setState({ dossiers: [] });
  });

  it('keeps the personal-data mark out of its cards', async () => {
    api = fakeWorkApi(routes);
    renderView();
    const name = await screen.findByText('Società Alfa Esempio S.r.l.');
    expect(within(name.closest('li') as HTMLElement).queryByText('dato personale')).toBeNull();
  });

  it('says what a practice is when there is none', async () => {
    api = fakeWorkApi({ ...routes, 'GET /work/practices': { data: { practices: [] } } });
    renderView();
    expect(await screen.findByText('Nessuna pratica')).toBeInTheDocument();
    expect(screen.getByText(/Una pratica è l’incarico di un cliente/)).toBeInTheDocument();
  });

  it('says a read failed and reads again on «Riprova»', async () => {
    api = fakeWorkApi({ ...routes, 'GET /work/practices': { status: 500, data: {} } });
    renderView();
    expect(await screen.findByText('Non riesco a leggere le pratiche.')).toBeInTheDocument();
    api.restore();
    api = fakeWorkApi(routes);
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Società Alfa Esempio S.r.l.')).toBeInTheDocument();
  });

  describe('when the events could not be read', () => {
    const failing = { ...routes, 'GET /work/events': { status: 500, data: {} } };

    it('says so with «Riprova», never «Nessun evento in arrivo» / «Nessun evento aperto», and reads again', async () => {
      api = fakeWorkApi(failing);
      renderView();
      expect(await screen.findByText('Non riesco a leggere gli eventi.')).toBeInTheDocument();
      expect(screen.queryByText('Nessun evento in arrivo')).toBeNull();
      expect(screen.queryByText('Nessun evento aperto')).toBeNull();
      expect(screen.getAllByText('Eventi non letti').length).toBeGreaterThan(0);
      api.restore();
      api = fakeWorkApi(routes);
      await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
      await waitFor(() => expect(screen.queryByText('Non riesco a leggere gli eventi.')).toBeNull());
      expect(screen.queryByText('Eventi non letti')).toBeNull();
      await waitFor(() => expect(screen.getByText('Società Alfa Esempio S.r.l.').closest('li')).toHaveTextContent('12/03/2027'));
    });

    it('says the same in the table of the «Elenco»', async () => {
      api = fakeWorkApi(failing);
      renderView();
      await screen.findByText('Non riesco a leggere gli eventi.');
      await userEvent.click(screen.getByRole('radio', { name: 'Elenco' }));
      const table = await screen.findByRole('table', { name: 'Pratiche del registro' });
      expect(table).not.toHaveTextContent('Nessun evento in arrivo');
      expect(table).toHaveTextContent('Eventi non letti');
    });

    it('does not answer the quick filters with zero practices as if it were true', async () => {
      api = fakeWorkApi(failing);
      renderView();
      await screen.findByText('Non riesco a leggere gli eventi.');
      await userEvent.click(screen.getByRole('radio', { name: 'Avvisi' }));
      expect(screen.queryByText('Nessuna pratica corrisponde ai filtri.')).toBeNull();
      expect(screen.queryByText('0 pratiche')).toBeNull();
      expect(screen.getByText(/gli eventi non sono stati letti/i)).toBeInTheDocument();
    });
  });

  it('says nothing of «Nessun evento in arrivo» while the events are on their way', async () => {
    let release: () => void = () => undefined;
    const hold = new Promise<void>((resolve) => { release = resolve; });
    api = fakeWorkApi(routes, hold);
    renderView();
    await screen.findByRole('heading', { level: 2, name: 'Registro' });
    expect(screen.queryByText('Nessun evento in arrivo')).toBeNull();
    expect(screen.queryByText('Nessun evento aperto')).toBeNull();
    release();
    expect(await screen.findByText('Società Alfa Esempio S.r.l.')).toBeInTheDocument();
  });

  it('sends the filters it is given', async () => {
    api = fakeWorkApi(routes);
    renderView();
    await screen.findByText('Società Alfa Esempio S.r.l.');
    await userEvent.click(screen.getByRole('combobox', { name: 'Stato' }));
    await userEvent.click(screen.getByRole('option', { name: 'Chiusa' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Area' }));
    await userEvent.click(screen.getByRole('option', { name: 'Giudiziale' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca nel registro' }), 'Alfa');
    await waitFor(() => {
      const last = api.sent.filter((c) => c.url === '/work/practices').at(-1);
      expect(last?.params).toMatchObject({ status: 'closed', area: 'judicial', text: 'Alfa' });
    });
  });

  it('creates a practice, says its code and opens its card; the client becomes a subject and a party', async () => {
    api = fakeWorkApi({
      ...routes,
      'POST /work/practices': { status: 201, data: { ...fx.practiceActive, code: 'P-003', version: 1 } },
      'GET /work/subjects': { data: { items: [], nextCursor: null } },
      'POST /work/subjects': { status: 201, data: { ...fx.subjectCard, id: 'sub-new' } },
      'POST /work/practices/P-003/parties': { status: 201, data: fx.partyClient },
    });
    renderView();
    await screen.findByText('Società Alfa Esempio S.r.l.');
    await userEvent.click(screen.getByRole('button', { name: 'Nuova pratica' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('LexCraft assegna il prossimo');
    await userEvent.type(within(dialog).getByLabelText('Cliente'), 'Delta Esempio');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crea la pratica' }));
    expect(await screen.findByText('scheda della pratica')).toBeInTheDocument();
    const post = api.sent.find((c) => c.method === 'post' && c.url === '/work/practices');
    // The practice carries no name of a person: the client is a subject of the address book, put in as a party.
    expect(JSON.parse(post?.data as string)).toEqual({});
    const subject = api.sent.find((c) => c.method === 'post' && c.url === '/work/subjects');
    expect(JSON.parse(subject?.data as string)).toEqual({ kind: 'person', name: 'Delta Esempio' });
    const party = api.sent.find((c) => c.method === 'post' && c.url === '/work/practices/P-003/parties');
    expect(JSON.parse(party?.data as string)).toEqual({ subjectId: 'sub-new', role: 'client' });
  });

  it('takes the subject already in the address book, read as the search reads it, and says when a party could not be saved', async () => {
    api = fakeWorkApi({
      ...routes,
      'POST /work/practices': { status: 201, data: { ...fx.practiceActive, code: 'P-003', version: 1 } },
      // «Societa» without its accent and two spaces: the same name as «Società Alfa Esempio S.r.l.».
      'GET /work/subjects': { data: fx.subjectList },
      'POST /work/practices/P-003/parties': { status: 500, data: { detail: 'x' } },
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderView();
    await screen.findByText('Società Alfa Esempio S.r.l.');
    await userEvent.click(screen.getByRole('button', { name: 'Nuova pratica' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Cliente'), 'Societa  Alfa Esempio S.r.l.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crea la pratica' }));
    await waitFor(() => expect(api.sent.some((c) => c.method === 'post' && c.url === '/work/practices/P-003/parties')).toBe(true));
    expect(api.sent.some((c) => c.method === 'post' && c.url === '/work/subjects')).toBe(false);
    const party = api.sent.find((c) => c.method === 'post' && c.url === '/work/practices/P-003/parties');
    expect(JSON.parse(party?.data as string)).toEqual({ subjectId: fx.subjectCard.id, role: 'client' });
    await screen.findByText('scheda della pratica');
    expect(plannerStore.getState().notice?.message).toMatch(/creata, ma senza cliente o controparte/);
    // The failure is logged by its status only: never a name.
    expect(warn.mock.calls.flat().join(' ')).not.toContain('Alfa');
    warn.mockRestore();
  });

  it('works by keyboard: Enter opens the dialog, Enter in a field creates the practice', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/practices': { status: 201, data: { ...fx.practiceActive, code: 'P-004', version: 1 } } });
    renderView();
    await screen.findByText('Società Alfa Esempio S.r.l.');
    screen.getByRole('button', { name: 'Nuova pratica' }).focus();
    await userEvent.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByLabelText('Cliente'));
    await userEvent.keyboard('Zeta Esempio{Enter}');
    expect(await screen.findByText('scheda della pratica')).toBeInTheDocument();
  });

  it('shows the server\'s refusal of a new practice and stays open', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/practices': { status: 409, data: { error: 'conflict', detail: 'Questo codice è già stato usato.' } } });
    renderView();
    await screen.findByText('Società Alfa Esempio S.r.l.');
    await userEvent.click(screen.getByRole('button', { name: 'Nuova pratica' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Codice'), 'P-001');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crea la pratica' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Questo codice è già stato usato.');
  });

  it('opens the filters behind «Filtri» (the row is hidden below md until then)', async () => {
    api = fakeWorkApi(routes);
    renderView();
    await screen.findByText('Società Alfa Esempio S.r.l.');
    const toggle = screen.getByRole('button', { name: 'Filtri' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('offers the firm’s members in its «Persona» menu, the first being «Ogni persona»', async () => {
    api = fakeWorkApi(routes);
    renderView();
    await screen.findByText('Società Alfa Esempio S.r.l.');
    await userEvent.click(screen.getByRole('combobox', { name: 'Persona' }));
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options[0]).toBe('Ogni persona');
    expect(options).toContain(fx.members[0].name);
  });

  it('shows the practices as cards, and as a table on «Elenco»; «Avvisi» keeps the ones that ring', async () => {
    api = fakeWorkApi(routes);
    renderView();
    const card = (await screen.findByText('Società Alfa Esempio S.r.l.')).closest('a') as HTMLElement;
    expect(card).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=quadro');
    await userEvent.click(screen.getByRole('radio', { name: 'Elenco' }));
    const table = screen.getByRole('table', { name: 'Pratiche del registro' });
    expect(within(table).getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Pratica', 'Cliente', 'Controparte', 'Stato', 'Responsabile', 'Prossimo evento', 'Aperti',
    ]);
    const row = within(table).getByText('Società Alfa Esempio S.r.l.', { selector: 'a span' }).closest('tr') as HTMLElement;
    expect(row).toHaveAttribute('data-practice', 'P-001');
    expect(row).toHaveTextContent('Beta Fittizia S.p.A.');
    expect(row).toHaveTextContent('Anna Rossi');
    expect(row).toHaveTextContent('Attiva');
    // The earliest open event not past, with its count.
    await waitFor(() => expect(row).toHaveTextContent('12/03/2027'));
    expect(row).toHaveTextContent(/manca 2 giorni|mancano 2 giorni/);
    expect(within(row).getByRole('link')).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=quadro');
    expect(table).not.toHaveTextContent('P-001');
    await userEvent.click(screen.getByRole('radio', { name: 'Avvisi' }));
    await waitFor(() => expect(screen.queryByText('Gamma Immaginaria S.r.l.')).toBeNull());
  });

  it('says «no result» in one sentence, for a search and for a quick choice', async () => {
    api = fakeWorkApi({ ...routes, 'GET /work/practices': { data: { practices: [] } } });
    renderView();
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Cerca nel registro' }), 'zzzzzz');
    expect(await screen.findByText('Nessuna pratica corrisponde ai filtri.')).toBeInTheDocument();
    expect(screen.queryByText(/a questa scelta/)).toBeNull();
  });

  it('opens the practice\'s page from a click anywhere on its table row, and the event\'s sheet from the next event', async () => {
    api = fakeWorkApi(routes);
    renderView();
    await screen.findByText('Società Alfa Esempio S.r.l.');
    await userEvent.click(screen.getByRole('radio', { name: 'Elenco' }));
    const table = screen.getByRole('table');
    const row = within(table).getByText('Beta Fittizia S.p.A.').closest('tr') as HTMLElement;
    const event = await within(row).findByRole('button', { name: /Controllo della riserva/ });
    await userEvent.click(event);
    expect(workStore.getState().eventCode).toBe('E-0005');
    await userEvent.click(within(row).getByText('Beta Fittizia S.p.A.'));
    expect(await screen.findByText('scheda della pratica')).toBeInTheDocument();
  });

  describe('a practice with only an open event with no date (T199)', () => {
    const only = { ...routes, 'GET /work/events': { data: { events: [fx.eventNoDate] } } };

    it('says «Senza data» on its card beside how many are open, never «Nessun evento in arrivo»', async () => {
      api = fakeWorkApi(only);
      renderView();
      const card = (await screen.findByText('Società Alfa Esempio S.r.l.')).closest('li') as HTMLElement;
      await waitFor(() => expect(card).toHaveTextContent('1 aperto'));
      expect(card).toHaveTextContent('Senza data');
      expect(card).not.toHaveTextContent('Nessun evento in arrivo');
    });

    it('says it in the table too, with the button that opens the event', async () => {
      api = fakeWorkApi(only);
      renderView();
      await screen.findByText('Società Alfa Esempio S.r.l.');
      await userEvent.click(screen.getByRole('radio', { name: 'Elenco' }));
      const row = within(screen.getByRole('table')).getByText('Società Alfa Esempio S.r.l.', { selector: 'a span' }).closest('tr') as HTMLElement;
      const event = await within(row).findByRole('button', { name: /Termine da fissare/ });
      expect(event).toHaveTextContent('Senza data');
      expect(row).not.toHaveTextContent('Nessun evento in arrivo');
      await userEvent.click(event);
      expect(workStore.getState().eventCode).toBe('E-0008');
    });
  });
});
