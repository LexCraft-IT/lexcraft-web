import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const listSessions = vi.fn();
const endSession = vi.fn();
const logoutAll = vi.fn();
vi.mock('../../../services/accountService', () => ({
  accountService: { listSessions: () => listSessions(), endSession: (id: string) => endSession(id) },
}));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ logoutAll }) }));

import { SessionsSection } from './SessionsSection';

const PHONE = { id: 's-phone', label: 'Safari su iOS', created_at: '2026-12-01T08:00:00.000Z', last_used_at: '2026-12-10T09:00:00.000Z', current: false };
const HERE = { id: 's-here', label: 'Firefox su macOS', created_at: '2026-12-02T08:00:00.000Z', last_used_at: '2026-12-10T08:00:00.000Z', current: true };

beforeEach(() => {
  listSessions.mockReset().mockResolvedValue([PHONE, HERE]);
  endSession.mockReset().mockResolvedValue(undefined);
  logoutAll.mockReset().mockResolvedValue(undefined);
});

/** Opens the confirmation from a button and presses its own one, once it answers (K1b). */
async function confirmFrom(button: RegExp, confirm: string) {
  fireEvent.click(await screen.findByRole('button', { name: button }));
  const dialog = await screen.findByRole('alertdialog');
  await waitFor(() => expect(dialog).toHaveAttribute('data-ready'));
  fireEvent.click(within(dialog).getByRole('button', { name: confirm }));
}

describe('SessionsSection', () => {
  it('lists the open sessions, this device first and said in words, with no button of its own', async () => {
    render(<SessionsSection />);
    const [first, second] = await screen.findAllByRole('listitem');
    expect(within(first).getByText('Firefox su macOS')).toBeInTheDocument();
    expect(within(first).getByText('Questo dispositivo, in uso ora')).toBeInTheDocument();
    expect(within(first).queryByRole('button')).toBeNull();
    expect(within(second).getByText(/ultimo uso/i)).toBeInTheDocument();
    expect(within(second).queryByText(/questo dispositivo/i)).toBeNull();
    expect(within(second).getByRole('button', { name: /chiudi la sessione safari su ios/i })).toBeInTheDocument();
  });

  it('closes one session only after a confirmation, then its row goes', async () => {
    render(<SessionsSection />);
    await screen.findAllByRole('listitem');
    await confirmFrom(/chiudi la sessione safari/i, 'Chiudi');
    await waitFor(() => expect(endSession).toHaveBeenCalledExactlyOnceWith('s-phone'));
    expect(await screen.findByText('Sessione chiusa: Safari su iOS.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1), { timeout: 3000 });
    expect(screen.getByText('Firefox su macOS')).toBeInTheDocument();
    expect(logoutAll).not.toHaveBeenCalled();
  });

  it('does nothing on «Annulla»', async () => {
    render(<SessionsSection />);
    fireEvent.click(await screen.findByRole('button', { name: /chiudi la sessione safari/i }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Annulla' }));
    expect(endSession).not.toHaveBeenCalled();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('a session already over (404) goes too, and says so', async () => {
    endSession.mockRejectedValue({ status: 404, message: 'Sessione non trovata' });
    render(<SessionsSection />);
    await confirmFrom(/chiudi la sessione safari/i, 'Chiudi');
    expect(await screen.findByText('La sessione era già chiusa: Safari su iOS.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1), { timeout: 3000 });
  });

  it('a failure keeps the row, says why and can be tried again', async () => {
    endSession.mockRejectedValue({ status: 500, message: 'Errore del server' });
    render(<SessionsSection />);
    await confirmFrom(/chiudi la sessione safari/i, 'Chiudi');
    expect(await screen.findByRole('alert')).toHaveTextContent('Errore del server');
    expect(screen.getByRole('button', { name: /chiudi la sessione safari/i })).toBeEnabled();
  });

  it('signs out of every device after a confirmation that says this one goes too', async () => {
    render(<SessionsSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Esci da tutti i dispositivi' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('compreso questo');
    expect(dialog).toHaveTextContent('Le applicazioni collegate restano collegate');
    expect(logoutAll).not.toHaveBeenCalled();
    await waitFor(() => expect(dialog).toHaveAttribute('data-ready'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Esci da tutti' }));
    await waitFor(() => expect(logoutAll).toHaveBeenCalledTimes(1));
    expect(endSession).not.toHaveBeenCalled();
  });

  it('says it when the sign-out from every device did not go through', async () => {
    logoutAll.mockRejectedValue({ message: 'Il server non risponde.' });
    render(<SessionsSection />);
    await confirmFrom(/^esci da tutti i dispositivi$/i, 'Esci da tutti');
    expect(await screen.findByRole('alert')).toHaveTextContent('Non risulta l’uscita da tutti i dispositivi. Il server non risponde.');
    expect(screen.getByRole('button', { name: 'Esci da tutti i dispositivi' })).toBeEnabled();
  });

  it('a list that cannot be read is tried again, and every device can be signed out all the same', async () => {
    listSessions.mockRejectedValueOnce({ status: 500, message: 'Errore del server' });
    render(<SessionsSection />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Errore del server');
    expect(screen.getByRole('button', { name: 'Esci da tutti i dispositivi' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
