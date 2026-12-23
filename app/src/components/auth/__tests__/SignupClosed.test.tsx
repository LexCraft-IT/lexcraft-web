import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';

vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ login: vi.fn(), loading: false, error: null }) }));
const calls = vi.hoisted(() => ({ status: vi.fn(), register: vi.fn() }));
vi.mock('../../../services/authService', () => ({
  isSessionKnown: () => true,
  getSignupStatus: () => calls.status(),
  register: (...args: unknown[]) => calls.register(...args),
  resendVerification: vi.fn(),
}));

import { renderAuth } from './renderAuth';

const TITLE = 'La fine della beta';
const panel = () => screen.getByRole('tabpanel');

beforeEach(() => {
  calls.status.mockReset().mockResolvedValue({ open: true });
  calls.register.mockReset();
});
afterEach(() => { vi.useRealTimers(); });

describe('«La fine della beta» (G-874)', () => {
  it('takes the form’s place while sign-up is closed, and leads to «Accedi» and to the app', async () => {
    calls.status.mockResolvedValue({ open: false });
    renderAuth('/register');
    expect(await within(panel()).findByRole('heading', { name: TITLE })).toBeInTheDocument();
    expect(screen.queryByLabelText('Conferma password')).toBeNull();
    // No address is collected here.
    expect(panel().querySelector('input')).toBeNull();
    expect(within(panel()).getByRole('link', { name: 'Scarica per Mac' })).toHaveAttribute('href', expect.stringContaining('.dmg'));
    fireEvent.click(within(panel()).getByRole('button', { name: 'Accedi' }));
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('/login'));
  });

  it('never shows on «Accedi», which works as ever', async () => {
    calls.status.mockResolvedValue({ open: false });
    renderAuth('/login');
    await act(async () => undefined);
    expect(within(panel()).queryByText(TITLE)).toBeNull();
    expect(within(panel()).getByRole('button', { name: 'Accedi' })).toBeEnabled();
  });

  it('says that few seats are left before the form is filled in, and only then', async () => {
    calls.status.mockResolvedValue({ open: true, few: true });
    const { unmount } = renderAuth('/register');
    expect(await within(panel()).findByText(/Il posto si prenota quando confermi l’indirizzo/)).toBeInTheDocument();
    unmount();
    calls.status.mockResolvedValue({ open: true, few: false });
    renderAuth('/register');
    await waitFor(() => expect(panel().querySelector('.invisible')).toBeNull());
    expect(within(panel()).queryByText(/Il posto si prenota/)).toBeNull();
  });

  it('leaves the form when the question fails, or is late', async () => {
    calls.status.mockRejectedValue(new Error('down'));
    const { unmount } = renderAuth('/register');
    await waitFor(() => expect(panel().querySelector('.invisible')).toBeNull());
    expect(within(panel()).getByLabelText('Email')).toBeInTheDocument();
    unmount();

    vi.useFakeTimers();
    calls.status.mockReturnValue(new Promise(() => undefined));
    renderAuth('/register');
    expect(panel().querySelector('.invisible')).not.toBeNull();
    act(() => { vi.advanceTimersByTime(1500); });
    expect(panel().querySelector('.invisible')).toBeNull();
  });

  it('takes the focus when it is reached from the link under «Accedi»', async () => {
    calls.status.mockResolvedValue({ open: false });
    renderAuth('/login');
    await act(async () => undefined);
    fireEvent.click(within(panel()).getByRole('button', { name: 'Registrati' }));
    expect(await within(panel()).findByRole('heading', { name: TITLE })).toHaveFocus();
  });

  it('a late «closed» takes the form away and keeps the focus on the page', async () => {
    vi.useFakeTimers();
    let answer: (value: { open: boolean }) => void = () => undefined;
    calls.status.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    renderAuth('/register');
    act(() => { vi.advanceTimersByTime(1500); });
    within(panel()).getByLabelText('Email').focus();
    await act(async () => { answer({ open: false }); });
    expect(within(panel()).getByRole('heading', { name: TITLE })).toHaveFocus();
  });

  it('answers a form sent as the last seat went, and takes the focus', async () => {
    calls.register.mockRejectedValue({ status: 403, message: 'x', data: { error: 'signup_closed' } });
    renderAuth('/register');
    await waitFor(() => expect(panel().querySelector('.invisible')).toBeNull());
    const type = (label: string, value: string) => fireEvent.change(within(panel()).getByLabelText(label), { target: { value } });
    type('Email', 'prova@example.test');
    type('Username', 'prova_1');
    type('Password', 'Abcdefg1');
    type('Conferma password', 'Abcdefg1');
    fireEvent.click(within(panel()).getByRole('button', { name: 'Crea account' }));
    const heading = await within(panel()).findByRole('heading', { name: TITLE });
    expect(heading).toHaveFocus();
    // The tabs are free again.
    fireEvent.click(screen.getByRole('tab', { name: 'Accedi' }));
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('/login'));
  });
});
