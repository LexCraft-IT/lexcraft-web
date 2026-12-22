import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: false, canUseDevMode: false, devMode: false, setDevMode: vi.fn(), isAuthenticated: true }) }));
vi.mock('../../../features/connections/ConnectedAppsSection', () => ({ ConnectedAppsSection: () => null }));
vi.mock('./SessionsSection', () => ({ SessionsSection: () => null }));
vi.mock('../../../features/merlt/privacy/MerltDataSection', () => ({ MerltDataSection: () => null }));
vi.mock('../../../services/accountService', () => ({ accountService: {} }));

// Whether the page runs inside the desktop app (the hook's own test covers how that is told).
let inApp = false;
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => inApp, useDesktopAppAnswer: () => inApp, _resetInDesktopAppForTests: () => {} }));
vi.mock('../../../services/localMcp', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/localMcp')>()),
  listMcpConnections: () => Promise.resolve({ available: true, connections: [], pending: [] }),
}));

const { readCalculators } = vi.hoisted(() => ({ readCalculators: vi.fn() }));
vi.mock('../../../services/localCalculators', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/localCalculators')>()),
  readCalculators: () => readCalculators(),
}));

import { SettingsPage } from './SettingsPage';
import { workStore } from '../work/workStore';
import { resetNotifications } from '../../ui/notifications/notifications';

function draw() {
  render(
    <MemoryRouter initialEntries={['/impostazioni']}>
      <Routes><Route path="/impostazioni" element={<SettingsPage />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  readCalculators.mockReset().mockResolvedValue(null);
  workStore.setState({ gate: { state: 'absent' } });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
});
afterEach(() => resetNotifications());

describe('Impostazioni — «App AI collegate» (the desktop app only)', () => {
  it('outside the app (the web): no entry in the index, no part on the page', async () => {
    inApp = false;
    draw();
    await screen.findByRole('heading', { name: 'Tema' });
    expect(within(screen.getByRole('navigation', { name: 'Parti delle impostazioni' })).queryByRole('link', { name: 'App AI collegate' })).toBeNull();
    expect(document.getElementById('app-ai-locali')).toBeNull();
    expect(document.getElementById('calcolatori')).toBeNull();
    expect(readCalculators).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'App AI collegate' })).toBeNull();
  });

  it('in the app: an entry in the index and the part on the page', async () => {
    inApp = true;
    draw();
    const link = await within(screen.getByRole('navigation', { name: 'Parti delle impostazioni' })).findByRole('link', { name: 'App AI collegate' });
    expect(link).toHaveAttribute('href', '#app-ai-locali');
    expect(await screen.findByRole('heading', { name: 'App AI collegate' })).toBeInTheDocument();
    expect(document.getElementById('app-ai-locali')).not.toBeNull();
  });
});

describe('Impostazioni — «Calcolatori per la tua IA» (an app that ships them)', () => {
  const index = () => within(screen.getByRole('navigation', { name: 'Parti delle impostazioni' }));

  it('in an app without them: no entry in the index, no part on the page', async () => {
    inApp = true;
    draw();
    await index().findByRole('link', { name: 'App AI collegate' });
    await waitFor(() => expect(readCalculators).toHaveBeenCalled());
    await readCalculators.mock.results[0].value;
    expect(index().queryByRole('link', { name: 'Calcolatori per la tua IA' })).toBeNull();
    expect(document.getElementById('calcolatori')).toBeNull();
  });

  it('in an app that has them: the entry and the part', async () => {
    inApp = true;
    readCalculators.mockResolvedValue({ profiles: [], chosenProfiles: ['tutti'], groups: [], files: 0 });
    draw();
    expect(await index().findByRole('link', { name: 'Calcolatori per la tua IA' })).toHaveAttribute('href', '#calcolatori');
    expect(await screen.findByRole('heading', { name: 'Calcolatori per la tua IA' })).toBeInTheDocument();
  });
});

// T201: the app's profile is local, with no password and no account online to delete; the local server refuses the
// deletion (403 `local_mode`), and the form said «Verifica la password». In the app the entry is not there.
describe('Impostazioni — «Elimina l’account…» (the web only)', () => {
  it('in the app: no entry and no form, the export kept', async () => {
    inApp = true;
    draw();
    expect(await screen.findByRole('button', { name: /Esporta i miei dati/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Elimina l’account…/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Elimina definitivamente/ })).toBeNull();
    expect(screen.queryByText(/elimina definitivamente l’account/i)).toBeNull();
  });

  it('on the web: the entry is there', async () => {
    inApp = false;
    draw();
    expect(await screen.findByRole('button', { name: /Elimina l’account…/ })).toBeInTheDocument();
  });
});

// T201: «Cancella i dati di questo computer», at the foot of «Dati e privacy», the app's alone.
describe('Impostazioni — «Cancella i dati di questo computer…» (the app only)', () => {
  it('is in the app', async () => {
    inApp = true;
    draw();
    expect(await screen.findByRole('button', { name: /Cancella i dati di questo computer…/ })).toBeInTheDocument();
  });

  it('is not on the web', async () => {
    inApp = false;
    draw();
    await screen.findByRole('button', { name: /Esporta i miei dati/ });
    expect(screen.queryByRole('button', { name: /Cancella i dati di questo computer…/ })).toBeNull();
  });
});
