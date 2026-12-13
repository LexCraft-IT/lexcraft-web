import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

// The page's own parts, reduced to what they hand over (their tests: this folder, `atti/`, `planner/`).
vi.mock('../../../services/assistantService', () => ({ assistantService: { features: vi.fn(async () => ({ assistantPassages: false })) } }));
vi.mock('../../../services/taskService', () => ({ taskService: { list: async () => ({ today: '2027-03-10', tasks: [], truncated: false }) } }));
vi.mock('../../../services/dossierService', () => ({ dossierService: { getSnapshots: vi.fn(async () => []), writesInFlight: vi.fn(() => 0) } }));
vi.mock('./DossierReadingView', () => ({ DossierReadingView: () => <div data-testid="lettura" /> }));
vi.mock('../atti/DossierAttiPanel', () => ({ DossierAttiPanel: () => null }));

import { appStore } from '../../../store/useAppStore';
import { DossierDetailView } from './DossierDetailView';
import type { Dossier } from '../../../types';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;

const lavoro = (id: string): Dossier => ({ id, title: 'Alfa Meccanica', kind: 'lavoro', createdAt: '2027-01-12T09:00:00Z', tags: [], items: [] });
const routes = {
  'GET /work/practices': { data: { practices: fx.practiceList } },
  'GET /work/views/practice/P-001': { data: fx.practiceCard },
  'GET /work/diary': { data: { entries: fx.diary } },
  'GET /work/members': { data: { members: fx.members } },
};

function renderView(dossier: Dossier) {
  appStore.setState({ dossiers: [dossier], pendingDossierItemIds: {}, pendingDossierOrders: {} });
  render(
    <MemoryRouter>
      <DossierDetailView dossier={dossier} onBack={() => {}} showToast={() => {}} />
    </MemoryRouter>,
  );
}
const tabs = () => screen.getAllByRole('tab').map((tab) => tab.textContent?.replace(/\d+$/, '').trim());
const trashButton = () => screen.getByRole('button', { name: 'Sposta nel cestino' });
// The store's delete: what the button does without a practice (the dossier goes to the trash, as before).
const deleteDossier = vi.fn(async () => ({ trashId: 't1' }));

beforeEach(() => {
  resetWork();
  deleteDossier.mockClear();
  appStore.setState({ deleteDossier } as never);
});
afterEach(() => {
  api?.restore();
  window.history.replaceState({}, '', '/');
});

describe('DossierDetailView and Work: three states', () => {
  // The web's proof: the gate says 404 and nothing of Work is drawn or asked beyond it.
  it('Work absent (the web): the page is the dossier\'s alone and only the gate\'s call is made', async () => {
    api = fakeWorkApi({});
    renderView(lavoro(fx.practiceActive.dossierId));
    await waitFor(() => expect(workStore.getState().gate.state).toBe('absent'));
    expect(api.work()).toEqual(['GET /work/status']);
    expect(tabs()).toEqual(['Fonti', 'Atti', 'Compiti', 'Cronologia']);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Alfa Meccanica$/);
    expect(screen.queryByText('P-001')).toBeNull();
    // Four icon buttons, no «⋯»; with no practice the trash deletes the dossier, as before.
    expect(screen.queryByRole('button', { name: 'Altre azioni' })).toBeNull();
    for (const name of ['Modifica', 'Confronta versioni', 'Preferiti']) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    await userEvent.click(trashButton());
    await waitFor(() => expect(deleteDossier).toHaveBeenCalledWith(fx.practiceActive.dossierId));
  });

  it('Work absent: «?vista=quadro» does not open a tab that is not there', async () => {
    window.history.replaceState({}, '', '/pratiche?vista=quadro');
    api = fakeWorkApi({});
    renderView(lavoro(fx.practiceActive.dossierId));
    await waitFor(() => expect(workStore.getState().gate.state).toBe('absent'));
    expect(screen.getByRole('tab', { name: /Fonti/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('opened with «?vista=quadro» it never shows «Fonti» first, and its tabs use the interface font', async () => {
    window.history.replaceState({}, '', '/pratiche?vista=quadro');
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView(lavoro(fx.practiceActive.dossierId));
    // While the card loads the selected tab is not «Fonti» (no flash, no Fonti→Quadro slide).
    expect(screen.queryByRole('tab', { name: /^Fonti/, selected: true })).toBeNull();
    await waitFor(() => expect(screen.getByRole('tab', { name: /^Quadro/ })).toHaveAttribute('aria-selected', 'true'));
    for (const tab of screen.getAllByRole('tab')) expect(tab.className).toContain('font-sans');
    // The card read to its end before the fake API goes (it went out to the network after the test, an «AggregateError»).
    expect(await screen.findByRole('button', { name: 'Modifica i dati della pratica' })).toBeInTheDocument();
  });

  it('Work present, dossier with no practice: the page is as it is without Work', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView(lavoro('dos-0099'));
    await waitFor(() => expect(api.work()).toContain('GET /work/practices'));
    expect(tabs()).toEqual(['Fonti', 'Atti', 'Compiti', 'Cronologia']);
    expect(screen.queryByText('P-001')).toBeNull();
    expect(api.work().some((r) => r.includes('/views/practice'))).toBe(false);
    await userEvent.click(trashButton());
    await waitFor(() => expect(deleteDossier).toHaveBeenCalledWith('dos-0099'));
    expect(api.sent.some((c) => c.method === 'delete')).toBe(false);
  });

  it('Work present, dossier with a practice: code and state under the title, Work\'s tabs, the practice\'s trash on its icon button and no dossier delete', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi({ ...routes, 'DELETE /work/practices/P-001': { data: { code: 'P-001', version: 4 } } });
    renderView(lavoro(fx.practiceActive.dossierId));
    const title = await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(title).toHaveTextContent('P-001'));
    // The title is the dossier's name with the code in front; the breadcrumb ends with both.
    expect(title).toHaveTextContent('Alfa Meccanica');
    expect(title.querySelector('[data-bar-leaf]')).toHaveAttribute('data-bar-leaf', 'P-001 Alfa Meccanica');
    expect(await screen.findByText('Un evento è scaduto da 5 giorni')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /18\/03\/2027 · Prima udienza/ })).toBeInTheDocument();
    // W2: no repetition — the tasks are in «Quadro» and the diary in «Cronologia», neither a tab of its own.
    expect(tabs()).toEqual(['Fonti', 'Atti', 'Quadro', 'Procedimenti', 'Cronologia', 'Parti', 'Tempo e spese', 'Addebiti e incassi', 'Documenti']);
    await userEvent.click(screen.getByRole('tab', { name: 'Quadro' }));
    expect(await screen.findByRole('button', { name: 'Modifica i dati della pratica' })).toBeInTheDocument();
    // The dossier's tasks under the practice's events, once.
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getAllByRole('heading', { name: /^Compiti/ })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { name: /^Compiti/ }).filter((h) => !h.closest('[hidden]'))).toHaveLength(1);
    await userEvent.click(screen.getByRole('tab', { name: 'Procedimenti' }));
    expect(await screen.findByRole('region', { name: /P-001-A/ })).toBeInTheDocument();
    await userEvent.click(trashButton());
    await waitFor(() => expect(api.sent.find((c) => c.method === 'delete')?.params).toEqual({ version: 3 }));
    expect(deleteDossier).not.toHaveBeenCalled();
  });

  it('opens on the section the address asks for; the old «diario» is «Cronologia», with the diary first (W2)', async () => {
    window.history.replaceState({}, '', '/pratiche?vista=diario');
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView(lavoro(fx.practiceActive.dossierId));
    expect(await screen.findByText('Telefonata con il cliente: conferma la strategia.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Cronologia' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Diario' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Le date delle fonti e delle note' })).toBeInTheDocument();
  });

  it('a study dossier opened with an address left from a practice («?vista=diario») opens on «Fonti»', async () => {
    window.history.replaceState({}, '', '/pratiche?vista=diario');
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView({ ...lavoro('studio-1'), kind: 'studio' });
    await waitFor(() => expect(screen.getByRole('tab', { name: /^Fonti/ })).toHaveAttribute('aria-selected', 'true'));
    expect(tabs()).toEqual(['Fonti', 'Atti', 'Compiti']);
  });

  it('«?vista=compiti» on a dossier with no practice stays on «Compiti»', async () => {
    window.history.replaceState({}, '', '/pratiche?vista=compiti');
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView(lavoro('senza-pratica'));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Compiti' })).toHaveAttribute('aria-selected', 'true'));
    expect(tabs()).toEqual(['Fonti', 'Atti', 'Compiti', 'Cronologia']);
  });

  it('the old «?vista=compiti» opens «Quadro», where the tasks are (W2)', async () => {
    window.history.replaceState({}, '', '/pratiche?vista=compiti');
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView(lavoro(fx.practiceActive.dossierId));
    expect(await screen.findByRole('button', { name: 'Modifica i dati della pratica' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Quadro' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: 'Compiti' })).toBeNull();
  });
});
