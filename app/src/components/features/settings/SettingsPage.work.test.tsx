import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: false, canUseDevMode: false, devMode: false, setDevMode: vi.fn(), isAuthenticated: true }) }));
vi.mock('../../../features/connections/ConnectedAppsSection', () => ({ ConnectedAppsSection: () => null }));
vi.mock('./SessionsSection', () => ({ SessionsSection: () => null }));
vi.mock('../../../features/merlt/privacy/MerltDataSection', () => ({ MerltDataSection: () => null }));
vi.mock('../../../services/accountService', () => ({ accountService: {} }));

import { SettingsPage } from './SettingsPage';
import { resetWork } from '../work/workStore';
import { fakeWorkApi } from '../work/__fixtures__/fakeWorkApi';
import * as fx from '../work/__fixtures__';
import { resetNotifications } from '../../ui/notifications/notifications';

let api: ReturnType<typeof fakeWorkApi>;

function Where() {
  const { pathname, search, hash } = useLocation();
  return <p data-testid="where">{pathname + search + hash}</p>;
}

function draw(at = '/impostazioni') {
  render(
    <MemoryRouter initialEntries={[at]}>
      <Routes><Route path="/impostazioni" element={<SettingsPage />} /></Routes>
      <Where />
    </MemoryRouter>,
  );
}

// The Work panel is a lazy chunk: the first import transforms it and its tree, which under load outlasts any wait the
// tests could fairly give. Warm it once, here, so the tests wait for the page and not for the compiler.
beforeAll(async () => {
  await import('../work/workViews');
}, 60000);

const INDEX = { name: 'Parti delle impostazioni' };

beforeEach(() => {
  resetWork();
  // `/version` is not Work's: it fails, as in the other tests of the page.
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
});
afterEach(() => {
  api?.restore();
  resetNotifications();
});

describe('Impostazioni — the «Work» part', () => {
  it('absent (the web): no entry in the index, no part on the page, no request but the gate\'s', async () => {
    api = fakeWorkApi({});
    draw('/impostazioni#work-liste');
    await waitFor(() => expect(api.work()).toEqual(['GET /work/status']));
    const index = screen.getByRole('navigation', INDEX);
    expect(within(index).queryByText('Work')).toBeNull();
    expect(within(index).queryByRole('link', { name: 'Liste dello studio' })).toBeNull();
    expect(document.getElementById('work-liste')).toBeNull();
    expect(document.getElementById('work-regole')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Work' })).toBeNull();
  });

  it('present: its group in the index with the four parts, and the rules drawn first', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status }, 'GET /work/rules': { data: { rules: fx.rules } } });
    draw();
    const index = screen.getByRole('navigation', INDEX);
    await within(index).findByText('Work');
    const group = within(index).getByRole('list', { name: 'Work' });
    expect(within(group).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#work-regole', '#work-festivita', '#work-liste', '#work-modelli', '#work-modelli-documento', '#work-studio', '#work-excel']);
    // The panel's chunk is lazy: a cold import can outlast the default wait.
    expect(await screen.findByText('Memoria ex art. 183, sesto comma, n. 1: trenta giorni dall’udienza.', {}, { timeout: 20000 })).toBeInTheDocument();
    expect(document.getElementById('work-regole')).not.toBeNull();
  });

  it('present: an index entry changes the anchor and the panel, and the panel works', async () => {
    api = fakeWorkApi({
      'GET /work/status': { data: fx.status },
      'GET /work/rules': { data: { rules: fx.rules } },
      'GET /work/lists/courts': { data: { items: fx.lists.courts } },
      'PUT /work/lists/courts': { data: { items: fx.lists.courts } },
    });
    draw();
    const index = screen.getByRole('navigation', INDEX);
    await userEvent.click(await within(index).findByRole('link', { name: 'Liste dello studio' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/impostazioni#work-liste');
    await screen.findByDisplayValue('Tribunale di Esempiopoli');
    expect(document.getElementById('work-liste')).not.toBeNull();
    await userEvent.type(screen.getByLabelText('Voce 1'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Salva l’elenco' }));
    await waitFor(() => expect(api.work()).toContain('PUT /work/lists/courts'));
  });

  it('present: an address to a part opens it once the gate has answered', async () => {
    api = fakeWorkApi({ 'GET /work/status': { data: fx.status }, 'GET /work/holidays': { data: { holidays: [] } } });
    draw('/impostazioni#work-festivita');
    expect(await screen.findByRole('heading', { name: 'Festività e sospensione' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Festività e sospensione' })).toHaveAttribute('aria-selected', 'true');
    expect(document.getElementById('work-festivita')).not.toBeNull();
  });
});
