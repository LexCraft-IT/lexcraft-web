import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const verifyEmail = vi.fn();
const forgotPassword = vi.fn();
const resetPassword = vi.fn();
vi.mock('../../../services/authService', () => ({
  verifyEmail: (...args: unknown[]) => verifyEmail(...args),
  forgotPassword: (...args: unknown[]) => forgotPassword(...args),
  resetPassword: (...args: unknown[]) => resetPassword(...args),
}));

import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from '../AccountLinkPages';

const TOKEN = 'a'.repeat(64);

function Landed() {
  return <p data-testid="landed">{useLocation().pathname}</p>;
}

/** The page opened by its address, the token in the fragment as the mail writes it (the page reads `window.location`). */
function open(path: string, page: React.ReactNode, hash = '') {
  window.history.replaceState(null, '', `${path}${hash}`);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={page} />
        <Route path="*" element={<Landed />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  verifyEmail.mockReset();
  forgotPassword.mockReset();
  resetPassword.mockReset();
});
afterEach(() => window.history.replaceState(null, '', '/'));

describe('VerifyEmailPage', () => {
  it('spends the token only on a click, takes the fragment off the address, and enters the app', async () => {
    verifyEmail.mockResolvedValue({ verified: true, pending_approval: false, user: { id: 'u' } });
    open('/verify-email', <VerifyEmailPage />, `#token=${TOKEN}`);
    expect(verifyEmail).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('');
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Segreta123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Conferma e accedi' }));
    expect(await screen.findByTestId('landed')).toHaveTextContent('/');
    expect(verifyEmail).toHaveBeenCalledWith(TOKEN, 'Segreta123');
  });

  it('says when an administrator must still approve the account', async () => {
    verifyEmail.mockResolvedValue({ verified: true, pending_approval: true });
    open('/verify-email', <VerifyEmailPage />, `#token=${TOKEN}`);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Segreta123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Conferma e accedi' }));
    expect(await screen.findByRole('heading', { name: 'Indirizzo confermato' })).toBeInTheDocument();
  });

  it('asks for the password before sending anything', async () => {
    open('/verify-email', <VerifyEmailPage />, `#token=${TOKEN}`);
    fireEvent.click(screen.getByRole('button', { name: 'Conferma e accedi' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('password');
    expect(verifyEmail).not.toHaveBeenCalled();
  });

  it('says the link is not valid without a token, and spends nothing', () => {
    open('/verify-email', <VerifyEmailPage />);
    expect(screen.getByRole('heading', { name: 'Link non valido' })).toBeInTheDocument();
    expect(verifyEmail).not.toHaveBeenCalled();
  });

  it('shows the server’s refusal', async () => {
    verifyEmail.mockRejectedValue({ status: 400, message: 'Il link non è valido o è scaduto. Chiedine uno nuovo.' });
    open('/verify-email', <VerifyEmailPage />, `#token=${TOKEN}`);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Segreta123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Conferma e accedi' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('scaduto');
  });
});

describe('ForgotPasswordPage', () => {
  it('sends the address and answers the same whatever it is', async () => {
    forgotPassword.mockResolvedValue({ message: 'ok' });
    open('/forgot-password', <ForgotPasswordPage />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'avv@studio.it' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invia il link' }));
    expect(await screen.findByRole('heading', { name: 'Controlla la posta' })).toBeInTheDocument();
    expect(forgotPassword).toHaveBeenCalledWith('avv@studio.it');
  });
});

describe('ResetPasswordPage', () => {
  it('checks the rule and the repetition before sending, then sends the token with the new password', async () => {
    resetPassword.mockResolvedValue({ message: 'ok' });
    open('/reset-password', <ResetPasswordPage />, `#token=${TOKEN}`);
    fireEvent.change(screen.getByLabelText('Nuova password'), { target: { value: 'Segreta123' } });
    fireEvent.change(screen.getByLabelText('Ripeti la nuova password'), { target: { value: 'Segreta124' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva la nuova password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('non coincidono');
    expect(resetPassword).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Ripeti la nuova password'), { target: { value: 'Segreta123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva la nuova password' }));
    expect(await screen.findByRole('heading', { name: 'Password aggiornata' })).toBeInTheDocument();
    expect(resetPassword).toHaveBeenCalledWith(TOKEN, 'Segreta123');
  });
});
