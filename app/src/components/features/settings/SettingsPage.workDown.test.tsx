import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: false, canUseDevMode: false, devMode: false, setDevMode: vi.fn(), isAuthenticated: true }) }));
vi.mock('../../../features/connections/ConnectedAppsSection', () => ({ ConnectedAppsSection: () => null }));
vi.mock('./SessionsSection', () => ({ SessionsSection: () => <p>Sessioni (segnaposto)</p> }));
vi.mock('../../../features/merlt/privacy/MerltDataSection', () => ({ MerltDataSection: () => null }));
vi.mock('../../../services/accountService', () => ({ accountService: {} }));
// Whether the page is the desktop app: `true` in the app, `undefined` when the local server did not say, `false` on the web.
// The real section is a lazy chunk and slow to load cold: a stand-in with a marker is all the test needs.
vi.mock('../work/workViews', () => ({ WorkSettingsSection: () => <p>Sezione Work (segnaposto)</p> }));
const app = vi.hoisted(() => ({ answer: true as boolean | undefined }));
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => false, useDesktopAppAnswer: () => app.answer, _resetInDesktopAppForTests: () => {} }));

import { SettingsPage } from './SettingsPage';
import { resetWork } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';
import { resetNotifications } from '../../ui/notifications/notifications';

let api: ReturnType<typeof fakeWorkApi>;

function draw() {
  render(<MemoryRouter initialEntries={['/impostazioni']}><Routes><Route path="/impostazioni" element={<SettingsPage />} /></Routes></MemoryRouter>);
}

beforeEach(() => {
  resetWork();
  app.answer = true;
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
});
afterEach(() => {
  api?.restore();
  resetNotifications();
});

describe('Impostazioni when Work does not answer', () => {
  it('in the desktop app: the Work part says it, with «Riprova» that reads the status again', async () => {
    const healthy = { on: false };
    api = fakeWorkApi({ 'GET /work/status': () => (healthy.on ? { data: fx.status } : { status: 503, data: {} }) });
    draw();
    expect(await screen.findByText('Non riesco a leggere lo stato di Work.')).toBeInTheDocument();
    healthy.on = true;
    await userEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(screen.queryByText('Non riesco a leggere lo stato di Work.')).toBeNull());
    expect(await screen.findByText('Sezione Work (segnaposto)')).toBeInTheDocument();
  });

  it('on the web (a 5xx or no network is not the app): no Work part, no error', async () => {
    app.answer = false;
    api = fakeWorkApi({ 'GET /work/status': { status: 503, data: {} } });
    draw();
    await waitFor(() => expect(api.work()).toEqual(['GET /work/status']));
    expect(screen.queryByText('Non riesco a leggere lo stato di Work.')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Work' })).toBeNull();
  });

  it('where the app cannot be told (no answer from the local server): Impostazioni is as it was', async () => {
    app.answer = undefined;
    api = fakeWorkApi({ 'GET /work/status': { status: 503, data: {} } });
    draw();
    await waitFor(() => expect(api.work()).toEqual(['GET /work/status']));
    expect(screen.queryByText('Non riesco a leggere lo stato di Work.')).toBeNull();
  });
});

describe('Impostazioni, «Dispositivi e sessioni»', () => {
  it('is on the web and not in the desktop app, whose local profile has no sign-in', async () => {
    api = fakeWorkApi({ 'GET /work/status': () => ({ data: fx.status }) });
    draw();
    expect(await screen.findByRole('link', { name: 'Applicazioni collegate' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Dispositivi e sessioni' })).toBeNull();
    expect(screen.queryByText('Sessioni (segnaposto)')).toBeNull();
    cleanup();
    app.answer = false;
    draw();
    expect(await screen.findByRole('link', { name: 'Dispositivi e sessioni' })).toHaveAttribute('href', '#sessioni');
    expect(screen.getByText('Sessioni (segnaposto)')).toBeInTheDocument();
  });
});
