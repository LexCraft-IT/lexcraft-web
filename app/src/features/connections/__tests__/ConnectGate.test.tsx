import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const getRequest = vi.fn();
const decide = vi.fn();
vi.mock('../connectionsService', () => ({
  connectionsService: {
    getRequest: (...args: unknown[]) => getRequest(...args),
    decide: (...args: unknown[]) => decide(...args),
  },
}));

const authState = vi.hoisted(() => ({ value: {} as Record<string, unknown>, login: vi.fn() }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ ...authState.value, login: authState.login }) }));
// The logo's drawing is not under test.
vi.mock('../../../components/ui/LexCraftLogo', () => ({ LexCraftLogo: () => <svg role="img" aria-label="LexCraft" /> }));

import { ConnectGate } from '../ConnectGate';

const DESKTOP_REQUEST = {
  id: 'req-1',
  client: { name: 'LexCraft — MacBook (macOS 27.2)', redirectHost: '127.0.0.1', registeredAutomatically: true, kind: 'desktop' },
  scopes: [{ scope: 'sources:read', label: 'Cercare e leggere le fonti pubbliche (norme e sentenze) con il tuo account' }],
  deletion: null,
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
};

const renderGate = () =>
  render(
    <MemoryRouter initialEntries={['/connect?request=req-1']}>
      <ConnectGate />
    </MemoryRouter>,
  );

beforeEach(() => {
  getRequest.mockReset();
  decide.mockReset();
  authState.login.mockReset();
});

describe('ConnectGate', () => {
  it('signed in: the consent page, no sign-in form', async () => {
    authState.value = { loading: false, isAuthenticated: true, user: { id: 'u1' }, error: null };
    getRequest.mockResolvedValue(DESKTOP_REQUEST);
    renderGate();
    expect(await screen.findByRole('heading', { name: 'Collega questo computer a LexCraft' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Password')).toBeNull();
  });

  it('not signed in: the sign-in form on this page, with no request read and no detour to /login', () => {
    authState.value = { loading: false, isAuthenticated: false, user: null, error: null };
    renderGate();
    expect(screen.getByRole('heading', { name: 'Accedi a LexCraft per continuare' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(getRequest).not.toHaveBeenCalled();
  });

  it('signing in from the form shows the consent in place', async () => {
    authState.value = { loading: false, isAuthenticated: false, user: null, error: null };
    getRequest.mockResolvedValue(DESKTOP_REQUEST);
    authState.login.mockImplementation(async () => {
      // `useAuth` now holds the user: the next render of the gate draws the consent.
      authState.value = { loading: false, isAuthenticated: true, user: { id: 'u1' }, error: null };
    });
    const view = renderGate();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'avv@studio.it' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Accedi' }));
    await waitFor(() => expect(authState.login).toHaveBeenCalledWith('avv@studio.it', 'Password1'));
    // The hook's state change re-renders the gate.
    view.rerender(
      <MemoryRouter initialEntries={['/connect?request=req-1']}>
        <ConnectGate />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Collega questo computer a LexCraft' })).toBeInTheDocument();
    expect(getRequest).toHaveBeenCalledWith('req-1');
  });

  it('while the session is first checked, the loading screen and not the form', () => {
    authState.value = { loading: true, isAuthenticated: false, user: null, error: null };
    renderGate();
    // The first check of the session: the loading screen, not the form.
    expect(screen.queryByLabelText('Email')).toBeNull();
    expect(screen.getByRole('status', { name: 'Caricamento di LexCraft' })).toBeInTheDocument();
  });

  it('signed in but the account unreadable: says so, as the protected routes do', () => {
    authState.value = { loading: false, isAuthenticated: true, user: null, error: null };
    renderGate();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(getRequest).not.toHaveBeenCalled();
  });
});
