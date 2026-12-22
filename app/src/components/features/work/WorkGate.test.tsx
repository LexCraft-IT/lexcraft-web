import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { WorkPage } from './WorkPage';
import { WorkSettingsRedirect } from './WorkSettingsRedirect';
import { WorkRoute } from './WorkRoute';
import { WorkRegisterView } from './WorkRegisterView';
import { WorkActsView } from './WorkActsView';
import { WorkEventSheet } from './WorkEventSheet';
import { openWorkEvent, resetWork, workStore } from './workStore';
import { fakeWorkApi } from './__fixtures__/fakeWorkApi';
import * as fx from './__fixtures__';

let api: ReturnType<typeof fakeWorkApi>;

beforeEach(() => resetWork());
afterEach(() => api?.restore());

function Where() {
  const { pathname, search, hash } = useLocation();
  return <p data-testid="where">{pathname + search + hash}</p>;
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/work/scadenziario" element={<h1>Attività</h1>} />
        <Route element={<WorkPage />}>
          <Route path="/work/registro" element={<WorkRoute><WorkRegisterView /></WorkRoute>} />
          <Route path="/work/depositi" element={<WorkRoute><WorkActsView /></WorkRoute>} />
        </Route>
        <Route path="/work/atti" element={<Navigate to="/pratiche" replace />} />
        <Route path="/pratiche" element={<p>le pratiche</p>} />
        <Route path="/work/impostazioni" element={<WorkSettingsRedirect />} />
        <Route path="/impostazioni" element={<h1>Impostazioni</h1>} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );
}

const WORK_NAV = { name: 'Viste di Work' };

describe('the gate of Work in three levels', () => {
  it('absent (404): no Work tabs, exactly one /api/work request, and the addresses lead to the planner', async () => {
    api = fakeWorkApi({});
    renderAt('/work/registro');
    expect(await screen.findByRole('heading', { level: 1, name: 'Attività' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', WORK_NAV)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Registro' })).toBeNull();
    expect(api.work()).toEqual(['GET /work/status']);
    expect(workStore.getState().gate.state).toBe('absent');
  });

  it('the old «Atti» address (LC53) still leads to the dossiers, absent or present', async () => {
    api = fakeWorkApi({});
    renderAt('/work/atti');
    expect(await screen.findByText('le pratiche')).toBeInTheDocument();
  });

  it('present: /work/atti is still the redirect; the acts view is at /work/depositi', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    renderAt('/work/atti');
    expect(await screen.findByText('le pratiche')).toBeInTheDocument();
  });

  it('unknown: nothing of Work flashes while the status is on its way', async () => {
    let release = () => {};
    const pending = new Promise<void>((resolve) => { release = resolve; });
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } }, pending);
    renderAt('/work/registro');
    expect(screen.queryByRole('navigation', WORK_NAV)).toBeNull();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    expect(screen.queryByRole('heading')).toBeNull();
    release();
    await waitFor(() => expect(workStore.getState().gate.state).not.toBe('unknown'));
  });

  it('present (200): the tabs, the view at its address, the title of the page', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    renderAt('/work/registro');
    const nav = await screen.findByRole('navigation', WORK_NAV);
    expect([...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/work/quadro', '/work/registro', '/work/depositi',
    ]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Registro');
    expect(screen.getByRole('heading', { level: 2, name: 'Registro' })).toBeInTheDocument();
    expect(screen.queryByText(/E-0001/)).toBeNull();
    expect(workStore.getState().gate).toEqual({ state: 'present', status: fx.status });
  });

  it('reads the status again when the tab comes back into view', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    renderAt('/work/registro');
    await screen.findByRole('navigation', WORK_NAV);
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    // The view's own reads (`/practices`…) are not the gate's: only the status is counted.
    await waitFor(() => expect(api.work().filter((r) => r === 'GET /work/status')).toHaveLength(2));
  });

  it('opens an event\'s sheet by its code from any view, once, in Work\'s page', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    renderAt('/work/registro');
    await screen.findByRole('navigation', WORK_NAV);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => openWorkEvent('E-0007'));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Evento E-0007');
  });

  it('is forgotten at sign-out', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    renderAt('/work/registro');
    await screen.findByRole('navigation', WORK_NAV);
    act(() => resetWork());
    expect(workStore.getState()).toMatchObject({ gate: { state: 'unknown' }, eventCode: null, classes: null });
  });
});

describe('Work that does not answer', () => {
  /** `/status` fails (5xx) until `healthy.on`, then answers 200. */
  function flakyStatus() {
    const healthy = { on: false };
    return { healthy, routes: { 'GET /work/status': () => (healthy.on ? { data: fx.status } : { status: 503, data: {} }) } };
  }

  it('shows the error with «Riprova» instead of a blank page, and «Riprova» brings the page', async () => {
    const { healthy, routes } = flakyStatus();
    api = fakeWorkApi(routes);
    renderAt('/work/registro');
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere lo stato di Work');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    healthy.on = true;
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByRole('navigation', WORK_NAV)).toBeInTheDocument();
    expect(screen.queryByText(/lo stato di Work/)).toBeNull();
  });

  it('no flash of error while the status is on its way', async () => {
    let release = () => {};
    const pending = new Promise<void>((resolve) => { release = resolve; });
    api = fakeWorkApi({ 'GET /work/status': { status: 503, data: {} } }, pending);
    renderAt('/work/registro');
    expect(screen.queryByRole('alert')).toBeNull();
    release();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('the redirect of the old settings address says it too, and «Riprova» goes on to Impostazioni', async () => {
    const { healthy, routes } = flakyStatus();
    api = fakeWorkApi(routes);
    renderAt('/work/impostazioni');
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere lo stato di Work');
    healthy.on = true;
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/impostazioni#work-regole'));
  });

  it('a gate already present does not go back for a failed re-read', async () => {
    const { healthy, routes } = flakyStatus();
    healthy.on = true;
    api = fakeWorkApi(routes);
    renderAt('/work/registro');
    await screen.findByRole('navigation', WORK_NAV);
    healthy.on = false;
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    await waitFor(() => expect(api.work().filter((r) => r === 'GET /work/status')).toHaveLength(2));
    expect(workStore.getState().gate.state).toBe('present');
    expect(screen.getByRole('navigation', WORK_NAV)).toBeInTheDocument();
    expect(screen.queryByText(/lo stato di Work/)).toBeNull();
  });

  it('the web (404) shows nothing of it', async () => {
    api = fakeWorkApi({});
    renderAt('/work/registro');
    expect(await screen.findByRole('heading', { level: 1, name: 'Attività' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('«Regole e liste» moved to Impostazioni', () => {
  const where = () => screen.getByTestId('where');

  it('present: /work/impostazioni leads to the Work part of Impostazioni, keeping the sub-view and the list', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    renderAt('/work/impostazioni?vista=liste&elenco=rites');
    await waitFor(() => expect(where()).toHaveTextContent('/impostazioni?elenco=rites#work-liste'));
  });

  it('present: with no sub-view it leads to the rules', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    renderAt('/work/impostazioni');
    await waitFor(() => expect(where()).toHaveTextContent('/impostazioni#work-regole'));
  });

  it('absent (the web): it leads to Impostazioni, with no error and no Work part', async () => {
    api = fakeWorkApi({});
    renderAt('/work/impostazioni?vista=liste');
    expect(await screen.findByRole('heading', { name: 'Impostazioni' })).toBeInTheDocument();
    expect(where()).toHaveTextContent(/^\/impostazioni$/);
  });

  it('is not one of Work\'s tabs any more', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    renderAt('/work/registro');
    const nav = await screen.findByRole('navigation', WORK_NAV);
    expect(nav).not.toHaveTextContent('Regole e liste');
  });
});

describe('WorkEventSheet', () => {
  it('draws nothing while no event is open', () => {
    render(<WorkEventSheet />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
