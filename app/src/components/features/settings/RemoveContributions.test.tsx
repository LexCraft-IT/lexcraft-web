import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const removeContributions = vi.fn();
const deleteAccount = vi.fn();
vi.mock('../../../services/accountService', () => ({
  accountService: {
    removeContributions: (password: string) => removeContributions(password),
    deleteAccount: (...args: unknown[]) => deleteAccount(...args),
    listSessions: async () => [],
  },
}));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: false, canUseDevMode: false, devMode: false, setDevMode: vi.fn() }) }));
vi.mock('../../../features/connections/ConnectedAppsSection', () => ({ ConnectedAppsSection: () => null }));
vi.mock('../../../features/merlt/privacy/MerltDataSection', () => ({ MerltDataSection: () => null }));
const app = vi.hoisted(() => ({ answer: false }));
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => app.answer, useDesktopAppAnswer: () => app.answer, _resetInDesktopAppForTests: () => {} }));

import { SettingsPage } from './SettingsPage';
import { workStore } from '../work/workStore';

const NOTHING = {
  glosse: { cancellate: 0, svuotate: 0 }, risposte: { cancellate: 0, svuotate: 0 }, validazioniForum: 0,
  schede: { ritirate: 0, cancellate: 0, senzaNome: 0 }, motivazioni: 0,
};

const draw = () => render(<MemoryRouter initialEntries={['/impostazioni']}><SettingsPage /></MemoryRouter>);
const opener = () => screen.getByRole('button', { name: 'Togli i miei contributi…' });
const field = () => screen.getByLabelText('Password corrente per togliere i contributi');
const submit = () => screen.getByRole('button', { name: 'Togli i miei contributi' });

beforeEach(() => {
  app.answer = false;
  removeContributions.mockReset().mockResolvedValue(NOTHING);
  deleteAccount.mockReset();
  workStore.setState({ gate: { state: 'absent' } });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
});

describe('«Togli i miei contributi…»', () => {
  it('says what goes, what stays without a name and what stays, before the password', () => {
    draw();
    expect(screen.queryByLabelText('Password corrente per togliere i contributi')).toBeNull();
    fireEvent.click(opener());
    const headings = ['Sparisce', 'Resta, senza il tuo nome', 'Resta tuo'].map((name) => screen.getByRole('heading', { level: 4, name }));
    for (const heading of headings) {
      expect(heading.compareDocumentPosition(field()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(submit()).toBeDisabled();
    expect(removeContributions).not.toHaveBeenCalled();
  });

  it('sends the password, then tells what was done, kind by kind', async () => {
    removeContributions.mockResolvedValue({
      ...NOTHING, glosse: { cancellate: 1, svuotate: 2 }, schede: { ritirate: 0, cancellate: 0, senzaNome: 1 },
    });
    draw();
    fireEvent.click(opener());
    fireEvent.change(field(), { target: { value: 'segreta' } });
    fireEvent.click(submit());
    expect(await screen.findByText('1 discussione cancellata')).toBeInTheDocument();
    expect(removeContributions).toHaveBeenCalledExactlyOnceWith('segreta');
    expect(screen.getByText('2 discussioni svuotate: restano le risposte degli altri')).toBeInTheDocument();
    expect(screen.getByText('1 scheda rimasta senza il tuo nome')).toBeInTheDocument();
    expect(screen.queryByText(/validazion.* ritirat/)).toBeNull();
    expect(screen.queryByLabelText('Password corrente per togliere i contributi')).toBeNull();
  });

  it('says when there was nothing to remove', async () => {
    draw();
    fireEvent.click(opener());
    fireEvent.change(field(), { target: { value: 'segreta' } });
    fireEvent.click(submit());
    expect(await screen.findByText('Non c’era niente da togliere.')).toBeInTheDocument();
  });

  it('opened again, from the account deletion too, it starts from the summary', async () => {
    draw();
    fireEvent.click(opener());
    fireEvent.change(field(), { target: { value: 'segreta' } });
    fireEvent.click(submit());
    await screen.findByText('Non c’era niente da togliere.');
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
    fireEvent.click(screen.getByRole('button', { name: /Elimina l’account…/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Togli prima i miei contributi…' }));
    expect(screen.queryByText('Non c’era niente da togliere.')).toBeNull();
    expect(field()).toHaveValue('');
  });

  it('a wrong password says so, empties the field and removes nothing from the page', async () => {
    removeContributions.mockRejectedValue({ status: 400, message: 'La password non è corretta' });
    draw();
    fireEvent.click(opener());
    fireEvent.change(field(), { target: { value: 'sbagliata' } });
    fireEvent.click(submit());
    expect(await screen.findByRole('alert')).toHaveTextContent('La password non è corretta');
    expect(field()).toHaveValue('');
    expect(screen.getByRole('heading', { level: 4, name: 'Sparisce' })).toBeInTheDocument();
  });

  it('does not close while it is on its way', async () => {
    let answer: (value: typeof NOTHING) => void = () => {};
    removeContributions.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    draw();
    fireEvent.click(opener());
    fireEvent.change(field(), { target: { value: 'segreta' } });
    fireEvent.click(submit());
    fireEvent.click(opener());
    expect(opener()).toHaveAttribute('aria-expanded', 'true');
    answer(NOTHING);
    expect(await screen.findByText('Non c’era niente da togliere.')).toBeInTheDocument();
  });

  it('is offered by «Elimina l’account…»: that form closes, and nothing is deleted', async () => {
    draw();
    fireEvent.click(screen.getByRole('button', { name: /Elimina l’account…/ }));
    expect(screen.getByText(/restano senza il tuo nome/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Togli prima i miei contributi…' }));
    await waitFor(() => expect(field()).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /Elimina l’account…/ })).toHaveAttribute('aria-expanded', 'false');
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('is not in the desktop app, nor offered there', () => {
    app.answer = true;
    draw();
    expect(screen.queryByRole('button', { name: 'Togli i miei contributi…' })).toBeNull();
    // Nor the account's deletion, which the app has not (T201).
    expect(screen.queryByRole('button', { name: /Elimina l’account…/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Togli prima i miei contributi…' })).toBeNull();
  });
});
