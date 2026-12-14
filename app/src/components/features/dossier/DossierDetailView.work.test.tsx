import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

// The page's own parts, reduced to what they hand over (their tests: this folder, `atti/`, `planner/`).
vi.mock('../../../services/assistantService', () => ({ assistantService: { features: vi.fn(async () => ({ assistantPassages: false })) } }));
vi.mock('../../../services/taskService', () => ({ taskService: { list: async () => ({ today: '2027-03-10', tasks: [], truncated: false }) } }));
vi.mock('../../../services/dossierService', () => ({ dossierService: { getSnapshots: vi.fn(async () => []), writesInFlight: vi.fn(() => 0) } }));
vi.mock('./DossierReadingView', () => ({ DossierReadingView: () => <div data-testid="lettura" /> }));
vi.mock('../atti/DossierAttiPanel', async () => {
  const { useEffect } = await import('react');
  return {
    // As the real panel: it says how many files it lists.
    DossierAttiPanel: ({ onCount }: { onCount?: (count: number) => void }) => {
      useEffect(() => onCount?.(0), [onCount]);
      return <div data-testid="atti" />;
    },
  };
});
// The surface: the web unless a test says the desktop app (where a dossier opens on its practice's «Quadro»).
const here = vi.hoisted(() => ({ inApp: false }));
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => here.inApp, useDesktopAppAnswer: () => here.inApp, desktopAppAnswer: () => Promise.resolve(here.inApp), _resetInDesktopAppForTests: () => {} }));

import { appStore } from '../../../store/useAppStore';
import { DossierDetailView } from './DossierDetailView';
import type { Dossier } from '../../../types';
import { resetWork, workStore } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';
import { practiceAccounts } from '../work/__fixtures__/addebiti';

let api: ReturnType<typeof fakeWorkApi>;

const lavoro = (id: string): Dossier => ({ id, title: 'Alfa Meccanica', kind: 'lavoro', createdAt: '2027-01-12T09:00:00Z', tags: [], items: [] });
const routes = {
  'GET /work/practices': { data: { practices: fx.practiceList } },
  'GET /work/views/practice/P-001': { data: fx.practiceCard },
  'GET /work/diary': { data: { entries: fx.diary } },
  'GET /work/members': { data: { members: fx.members } },
  // What the practice's head and «Quadro» read beside the card.
  'GET /work/rules': { data: { rules: fx.rules } },
  'GET /work/practices/P-001/parties': { data: fx.parties },
  'GET /work/practices/P-001/accounts': { data: practiceAccounts },
  'GET /work/practices/P-001/documents/summary': { data: { practice: { code: 'P-001' }, count: 3, bytes: 3000, byType: [], folders: [] } },
  'GET /work/documents': { data: { documents: [], nextCursor: null } },
};

function renderView(dossier: Dossier) {
  appStore.setState({ dossiers: [dossier], pendingDossierItemIds: {}, pendingDossierOrders: {} });
  render(
    <MemoryRouter>
      <DossierDetailView dossier={dossier} onBack={() => {}} showToast={() => {}} />
    </MemoryRouter>,
  );
}
const tabs = () => screen.getAllByRole('tab').map((tab) => tab.textContent?.replace(/[,\s]*\d+$/, '').trim());
const trashButton = () => screen.getByRole('button', { name: 'Sposta nel cestino' });
// The store's delete: what the button does without a practice (the dossier goes to the trash, as before).
const deleteDossier = vi.fn(async () => ({ trashId: 't1' }));

beforeEach(() => {
  here.inApp = false;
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

  it('Work present, dossier with a practice: the code and state over the name, the practice in four boxes, seven tabs, one full button and the rest in «Altre azioni» (R9, G-792)', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi({ ...routes, 'DELETE /work/practices/P-001': { data: { code: 'P-001', version: 4 } } });
    renderView(lavoro(fx.practiceActive.dossierId));
    const title = await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(title).toHaveTextContent('P-001'));
    // The title is the dossier's name under its code and state; the breadcrumb ends with code and name.
    expect(title).toHaveTextContent(/^P-001AttivaAlfa Meccanica$/);
    expect(title.querySelector('[data-bar-leaf]')).toHaveAttribute('data-bar-leaf', 'P-001 Alfa Meccanica');
    // The practice in four boxes; the next term is the expired payment, said once.
    const head = await screen.findByLabelText('La pratica in breve');
    expect(within(head).getAllByRole('term').map((term) => term.textContent)).toEqual(['Cliente', 'Autorità', 'R.G.', 'Prossimo termine']);
    expect(within(head).getByRole('button', { name: 'Pagamento del contributo unificato, ven 5 mar' })).toBeInTheDocument();
    expect(screen.queryByText(/Un evento è scaduto/)).toBeNull();
    // No line of facts («Pratica di lavoro · creata il…») over the boxes.
    expect(screen.queryByText(/creata il/)).toBeNull();
    // Seven tabs in the order of the work, each with what it holds where that is a number: the tasks and the parties
    // are in «Quadro», the diary in «Diario»; the acts (the product) and the documents (the material) stay two.
    expect(tabs()).toEqual(['Quadro', 'Procedimenti', 'Atti', 'Documenti', 'Fonti', 'Diario', 'Contabilità']);
    expect(screen.getByRole('tablist', { name: 'Sezioni della pratica' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^Procedimenti/ })).toHaveTextContent('Procedimenti, 1');
    await waitFor(() => expect(screen.getByRole('tab', { name: /^Documenti/ })).toHaveTextContent('Documenti, 3'));
    expect(screen.getByRole('tab', { name: /^Atti/ })).toHaveTextContent('Atti, 0');
    expect(screen.getByRole('tab', { name: /^Fonti/ })).toHaveTextContent('Fonti, 0');
    // On the web's surface a page opens on «Fonti»; «Quadro» is a click away.
    expect(screen.getByRole('tab', { name: /^Fonti/ })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'Quadro' }));
    expect(await screen.findByRole('button', { name: 'Modifica i dati della pratica' })).toBeInTheDocument();
    // The dossier's tasks are a block of the Quadro, «Da fare», once; the parties are another.
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getAllByRole('heading', { name: /^Da fare/ }).filter((h) => !h.closest('[hidden]'))).toHaveLength(1);
    expect(screen.queryByRole('heading', { name: /^Compiti/ })).toBeNull();
    expect(await within(panel).findByRole('list', { name: 'Parti della pratica' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /^Procedimenti/ }));
    expect(await screen.findByRole('region', { name: /P-001-A/ })).toBeInTheDocument();
    // One full button, «Aggiungi», and the rest in «Altre azioni»: the trash there is the practice's, not the dossier's.
    expect(screen.getByRole('button', { name: 'Aggiungi' })).toHaveClass('bg-toga-600');
    for (const name of ['Modifica', 'Confronta versioni', 'Preferiti', 'Sposta nel cestino', 'Esporta']) expect(screen.queryByRole('button', { name })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Altre azioni sulla pratica' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Modifica', 'Aggiungi ai preferiti', 'Confronta versioni', 'Esporta in PDF', 'Copia link di condivisione', 'Esporta in JSON', 'Salva snapshot', 'Pubblica nel Forum', 'Sposta nel cestino',
    ]);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sposta nel cestino' }));
    await waitFor(() => expect(api.sent.find((c) => c.method === 'delete')?.params).toEqual({ version: 3 }));
    expect(deleteDossier).not.toHaveBeenCalled();
  });

  it('in the desktop app a practice opens on «Quadro», its first tab; a dossier with no practice on «Fonti»', async () => {
    here.inApp = true;
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView(lavoro(fx.practiceActive.dossierId));
    // Never «Fonti» first and then a change; nor the dossier's row of buttons first and the practice's head after; nor
    // the dossier's four tabs first: while the practice is read the row is already the practice's.
    expect(screen.queryByRole('tab', { name: /^Fonti/, selected: true })).toBeNull();
    expect(tabs()).toEqual(['Quadro', 'Procedimenti', 'Atti', 'Documenti', 'Fonti', 'Diario', 'Contabilità']);
    expect(screen.queryByRole('button', { name: 'Esporta' })).toBeNull();
    expect(screen.queryByText(/creata il/)).toBeNull();
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Quadro' })).toHaveAttribute('aria-selected', 'true'));
    expect(await screen.findByRole('region', { name: 'Termini e udienze' })).toBeInTheDocument();
    cleanup();
    api.restore();
    api = fakeWorkApi(routes);
    renderView(lavoro('dos-0099'));
    await waitFor(() => expect(screen.getByRole('tab', { name: /^Fonti/ })).toHaveAttribute('aria-selected', 'true'));
    expect(tabs()).toEqual(['Fonti', 'Atti', 'Compiti', 'Cronologia']);
  });

  it('in the app a status of Work that could not be read is not waited for: the page is the dossier\'s, on «Fonti»', async () => {
    here.inApp = true;
    workStore.setState({ gate: { state: 'unknown' }, statusFailed: true });
    // The status keeps failing: the gate stays `unknown`.
    api = fakeWorkApi({ 'GET /work/status': { status: 500, data: { detail: 'boom' } } });
    renderView(lavoro(fx.practiceActive.dossierId));
    await waitFor(() => expect(screen.getByRole('tab', { name: /^Fonti/ })).toHaveAttribute('aria-selected', 'true'));
    expect(tabs()).toEqual(['Fonti', 'Atti', 'Compiti', 'Cronologia']);
    // The dossier's own head: its line of facts and its buttons, no empty place held for a practice that is not coming.
    expect(document.querySelector('[data-practice-head-pending]')).toBeNull();
    for (const name of ['Modifica', 'Confronta versioni', 'Preferiti']) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getByText(/creata il/)).toBeInTheDocument();
  });

  it('the surface\'s answer arriving after the first draw still opens a practice on «Quadro»', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    const dossier = lavoro(fx.practiceActive.dossierId);
    appStore.setState({ dossiers: [dossier], pendingDossierItemIds: {}, pendingDossierOrders: {} });
    const page = () => <MemoryRouter><DossierDetailView dossier={dossier} onBack={() => {}} showToast={() => {}} /></MemoryRouter>;
    const { rerender } = render(page());
    here.inApp = true;
    rerender(page());
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Quadro' })).toHaveAttribute('aria-selected', 'true'));
  });

  it('a count that could not be read is not drawn: «Documenti» says no number, never a zero', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi({ ...routes, 'GET /work/practices/P-001/documents/summary': { status: 500, data: { detail: 'boom' } } });
    renderView(lavoro(fx.practiceActive.dossierId));
    await screen.findByLabelText('La pratica in breve');
    await waitFor(() => expect(api.work()).toContain('GET /work/practices/P-001/documents/summary'));
    expect(screen.getByRole('tab', { name: /^Documenti/ }).querySelector('[data-tab-count]')).toBeNull();
    expect(screen.getByRole('tab', { name: /^Atti/ })).toHaveTextContent('Atti, 0');
  });

  it('«Aggiungi» offers a hearing or a term first, then what goes into the dossier; a task is the Quadro\'s quick field alone (G-806)', async () => {
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView(lavoro(fx.practiceActive.dossierId));
    await screen.findByLabelText('La pratica in breve');
    await userEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Udienza o termine', 'Articoli da una norma', 'Nota', 'Cerca un articolo']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Udienza o termine' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    // No «Nuovo impegno» anywhere on the page.
    expect(screen.queryByRole('button', { name: 'Nuovo impegno' })).toBeNull();
  });

  it('opens on the section the address asks for; the old «diario» is «Diario», with the practice\'s diary first (W2)', async () => {
    window.history.replaceState({}, '', '/pratiche?vista=diario');
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView(lavoro(fx.practiceActive.dossierId));
    expect(await screen.findByText('Telefonata con il cliente: conferma la strategia.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Diario' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Diario' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Le date delle fonti e delle note' })).toBeInTheDocument();
  });

  it('the old «?vista=parti» opens «Quadro», where the parties are; «Atti» and «Documenti» are two tabs, each its own (G-792)', async () => {
    window.history.replaceState({}, '', '/pratiche?vista=parti');
    workStore.setState({ gate: { state: 'present', status: fx.status } });
    api = fakeWorkApi(routes);
    renderView(lavoro(fx.practiceActive.dossierId));
    expect(await screen.findByRole('list', { name: 'Parti della pratica' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Quadro' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: 'Parti' })).toBeNull();
    cleanup();
    api.restore();
    window.history.replaceState({}, '', '/pratiche?vista=atti');
    api = fakeWorkApi(routes);
    renderView(lavoro(fx.practiceActive.dossierId));
    await screen.findByLabelText('La pratica in breve');
    expect(screen.getByRole('tab', { name: /^Atti/ })).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel');
    // «Atti» shows the dossier's acts and nothing of the practice's documents…
    expect(within(panel).getByTestId('atti').closest('[hidden]')).toBeNull();
    expect(within(panel).queryByRole('heading', { name: 'Documenti' })).toBeNull();
    // …and «Documenti» the practice's documents, the acts hidden.
    await userEvent.click(screen.getByRole('tab', { name: /^Documenti/ }));
    expect(await within(panel).findByRole('heading', { name: 'Documenti' })).toBeInTheDocument();
    expect(within(panel).getByTestId('atti').closest('[hidden]')).not.toBeNull();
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
