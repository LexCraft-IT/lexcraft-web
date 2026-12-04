import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { WorkRegisterView } from './WorkRegisterView';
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
  'GET /work/practices': { data: { practices: fx.practiceList } },
  'GET /work/events': { data: { events: fx.eventList } },
  'GET /work/lists/persons': { data: { items: fx.lists.persons } },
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
  it('lists a row per practice with its code, client, state and next event, and focuses the heading', async () => {
    api = fakeWorkApi(routes);
    renderView();
    const first = await screen.findByText('P-001');
    const row = first.closest('li') as HTMLElement;
    expect(row).toHaveTextContent('Società Alfa Esempio S.r.l.');
    expect(row).toHaveTextContent('Attiva');
    // The earliest open event not past: E-0005 (12/03) comes before E-0001 (18/03).
    await waitFor(() => expect(row).toHaveTextContent('12/03/2027'));
    expect(screen.getByRole('heading', { level: 2, name: 'Registro' })).toHaveFocus();
    expect(within(row).getByRole('link')).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=quadro');
    expect(screen.getByText('P-002').closest('li')).toHaveTextContent('Chiusa');
  });

  it('keeps the personal-data mark and the monospace font out of its rows', async () => {
    api = fakeWorkApi(routes);
    renderView();
    const code = await screen.findByText('P-001');
    expect(code).toHaveClass('font-sans', 'tabular-nums');
    expect(within(code.closest('li') as HTMLElement).queryByText('dato personale')).toBeNull();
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
    expect(await screen.findByText('P-001')).toBeInTheDocument();
  });

  it('sends the filters it is given', async () => {
    api = fakeWorkApi(routes);
    renderView();
    await screen.findByText('P-001');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Stato' }), 'closed');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Area' }), 'judicial');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca' }), 'Alfa');
    await waitFor(() => {
      const last = api.sent.filter((c) => c.url === '/work/practices').at(-1);
      expect(last?.params).toMatchObject({ status: 'closed', area: 'judicial', text: 'Alfa' });
    });
  });

  it('creates a practice, says its code and opens its card', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/practices': { status: 201, data: { ...fx.practiceActive, code: 'P-003', version: 1 } } });
    renderView();
    await screen.findByText('P-001');
    await userEvent.click(screen.getByRole('button', { name: 'Nuova pratica' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('LexCraft assegna il prossimo');
    await userEvent.type(within(dialog).getByLabelText('Cliente'), 'Delta Esempio');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crea la pratica' }));
    expect(await screen.findByText('scheda della pratica')).toBeInTheDocument();
    const post = api.sent.find((c) => c.method === 'post' && c.url === '/work/practices');
    expect(JSON.parse(post?.data as string)).toEqual({ client: 'Delta Esempio' });
  });

  it('works by keyboard: Enter opens the dialog, Enter in a field creates the practice', async () => {
    api = fakeWorkApi({ ...routes, 'POST /work/practices': { status: 201, data: { ...fx.practiceActive, code: 'P-004', version: 1 } } });
    renderView();
    await screen.findByText('P-001');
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
    await screen.findByText('P-001');
    await userEvent.click(screen.getByRole('button', { name: 'Nuova pratica' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Codice'), 'P-001');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crea la pratica' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Questo codice è già stato usato.');
  });

  it('opens the filters behind «Filtri» (the row is hidden below md until then)', async () => {
    api = fakeWorkApi(routes);
    renderView();
    await screen.findByText('P-001');
    const toggle = screen.getByRole('button', { name: 'Filtri' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows the practices as cards, and as rows on «Elenco»; «Allarmi» keeps the ones that ring', async () => {
    api = fakeWorkApi(routes);
    renderView();
    const card = (await screen.findByText('P-001')).closest('a') as HTMLElement;
    expect(card).toHaveAttribute('href', '/pratiche?dossier=dos-0001&vista=quadro');
    await userEvent.click(screen.getByRole('radio', { name: 'Elenco' }));
    expect(screen.getByText('P-001').closest('li')).toHaveAttribute('data-practice', 'P-001');
    await userEvent.click(screen.getByRole('radio', { name: 'Allarmi' }));
    await waitFor(() => expect(screen.queryByText('P-002')).toBeNull());
  });
});
