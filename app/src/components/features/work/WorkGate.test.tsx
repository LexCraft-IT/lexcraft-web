import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { OpusPage } from '../planner/OpusPage';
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

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/work" element={<OpusPage />}>
          <Route path="scadenziario" element={<p>vista del planner</p>} />
          <Route path="registro" element={<WorkRoute><WorkRegisterView /></WorkRoute>} />
          <Route path="depositi" element={<WorkRoute><WorkActsView /></WorkRoute>} />
        </Route>
        <Route path="/work/atti" element={<Navigate to="/pratiche" replace />} />
        <Route path="/pratiche" element={<p>le pratiche</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const WORK_NAV = { name: 'Registro e agenda di Work' };

describe('the gate of Work in three levels', () => {
  it('absent (404): no Work tabs, exactly one /api/work request, and the addresses lead to the planner', async () => {
    api = fakeWorkApi({});
    renderAt('/work/registro');
    expect(await screen.findByText('vista del planner')).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Attività');
    release();
    await waitFor(() => expect(workStore.getState().gate.state).not.toBe('unknown'));
  });

  it('present (200): the tabs, the view at its address, the title of the page', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status } });
    renderAt('/work/registro');
    const nav = await screen.findByRole('navigation', WORK_NAV);
    expect([...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/work/registro', '/work/agenda', '/work/depositi', '/work/allarmi', '/work/impostazioni',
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

describe('WorkEventSheet', () => {
  it('draws nothing while no event is open', () => {
    render(<WorkEventSheet />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
