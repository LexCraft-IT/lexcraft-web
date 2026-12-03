import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const getOnlineState = vi.fn();
const requestOnlineSignIn = vi.fn();
vi.mock('../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/localOnline')>()),
  getOnlineState: (...args: unknown[]) => getOnlineState(...args),
  requestOnlineSignIn: (...args: unknown[]) => requestOnlineSignIn(...args),
}));

import { CONNECTED_MOMENT_MS, ConnectOnlinePanel } from './ConnectOnlinePanel';
import { ONLINE_POLL_LIMIT_MS, ONLINE_POLL_MS } from '../../hooks/useOnlineSignIn';

const OUT = { available: true, signedIn: false, glosse: false };
const IN = { available: true, signedIn: true, glosse: false };

/** Lets the promises already in flight settle, with the clock held (the timers are faked). */
const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  getOnlineState.mockReset().mockResolvedValue(OUT);
  requestOnlineSignIn.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('ConnectOnlinePanel', () => {
  it('says what to do and what leaves the computer, with «Collega» (contract §7.5)', async () => {
    render(<ConnectOnlinePanel onConnected={vi.fn()} />);
    await settle();
    expect(screen.getByText('Collega LexCraft al tuo account per cercare norme e sentenze.')).toBeInTheDocument();
    expect(screen.getByText('Le parole che cerchi escono dal computer verso LexCraft, come sul web; i dati delle pratiche non escono mai.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collega' })).toBeEnabled();
    expect(requestOnlineSignIn).not.toHaveBeenCalled();
  });

  it('asks the app to sign in, waits for the browser, polls every 2 s and, once signed in, runs the request again', async () => {
    const onConnected = vi.fn();
    render(<ConnectOnlinePanel onConnected={onConnected} />);
    await settle();
    getOnlineState.mockClear();

    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    expect(requestOnlineSignIn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Completa l’accesso nel browser…');
    expect(screen.queryByRole('button', { name: 'Collega' })).toBeNull();

    // (The state asked once before the request, to know what it was; then every 2 s.)
    getOnlineState.mockClear();
    await tick(ONLINE_POLL_MS);
    await tick(ONLINE_POLL_MS);
    expect(getOnlineState).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent('Completa l’accesso nel browser…');
    expect(onConnected).not.toHaveBeenCalled();

    getOnlineState.mockResolvedValue(IN);
    await tick(ONLINE_POLL_MS);
    expect(screen.getByRole('status')).toHaveTextContent('Collegato a LexCraft online');
    // The moment of «Collegato», then the failed request runs again, by itself.
    expect(onConnected).not.toHaveBeenCalled();
    await tick(CONNECTED_MOMENT_MS);
    expect(onConnected).toHaveBeenCalledTimes(1);

    // The polling is over.
    getOnlineState.mockClear();
    await tick(ONLINE_POLL_MS * 3);
    expect(getOnlineState).not.toHaveBeenCalled();
  });

  it('already signed in as the panel opens (a token the online server refused): never retries by itself, offers «Riprova» and «Collega di nuovo»', async () => {
    getOnlineState.mockResolvedValue(IN);
    const onConnected = vi.fn();
    render(<ConnectOnlinePanel onConnected={onConnected} />);
    await settle();
    expect(screen.queryByRole('status')).toBeNull();
    await tick(CONNECTED_MOMENT_MS * 5);
    expect(onConnected).not.toHaveBeenCalled();
    expect(requestOnlineSignIn).not.toHaveBeenCalled();

    // «Riprova» is a hand's retry, once per press.
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(onConnected).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Collega di nuovo' })).toBeEnabled();
  });

  it('«Collega di nuovo» from a signed-in app waits for a change, never retries on the state it already had, and keeps «Riprova»', async () => {
    getOnlineState.mockResolvedValue(IN);
    const onConnected = vi.fn();
    render(<ConnectOnlinePanel onConnected={onConnected} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega di nuovo' }));
    await settle();
    expect(requestOnlineSignIn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Completa l’accesso nel browser…');
    await tick(ONLINE_POLL_MS * 3);
    expect(onConnected).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument();

    // The app lets go of the token and signs in again: that is a change, and it retries once.
    getOnlineState.mockResolvedValue(OUT);
    await tick(ONLINE_POLL_MS);
    getOnlineState.mockResolvedValue(IN);
    await tick(ONLINE_POLL_MS);
    await tick(CONNECTED_MOMENT_MS);
    expect(onConnected).toHaveBeenCalledTimes(1);
  });

  it('offers «Riapri il browser» while waiting: the same request again, the waiting not restarted', async () => {
    render(<ConnectOnlinePanel onConnected={vi.fn()} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    expect(requestOnlineSignIn).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Riapri il browser' }));
    expect(requestOnlineSignIn).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent('Completa l’accesso nel browser…');
  });

  it('waits five minutes and thirty seconds: the shell\'s five minutes start after its discovery and registration', async () => {
    expect(ONLINE_POLL_LIMIT_MS).toBe(330_000);
    render(<ConnectOnlinePanel onConnected={vi.fn()} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    await tick(5 * 60 * 1000 + 10_000);
    expect(screen.getByRole('status')).toHaveTextContent('Completa l’accesso nel browser…');
    await tick(30_000);
    expect(screen.getByRole('alert')).toHaveTextContent('L’accesso non è stato completato');
  });

  it('from an app that already looked signed in, the wait ending is not said to be a failure: a neutral line, «Riprova» and «Collega di nuovo»', async () => {
    getOnlineState.mockResolvedValue(IN);
    const onConnected = vi.fn();
    render(<ConnectOnlinePanel onConnected={onConnected} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega di nuovo' }));
    await settle();
    await tick(ONLINE_POLL_LIMIT_MS + ONLINE_POLL_MS);
    expect(screen.queryByText(/non è stato completato/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Se hai completato l’accesso nel browser, premi Riprova.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collega di nuovo' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(onConnected).toHaveBeenCalledTimes(1);
    // Never by itself.
    await tick(ONLINE_POLL_MS * 5);
    expect(onConnected).toHaveBeenCalledTimes(1);
  });

  it('stops when the wait is over and offers «Collega» again', async () => {
    render(<ConnectOnlinePanel onConnected={vi.fn()} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    await tick(ONLINE_POLL_LIMIT_MS + ONLINE_POLL_MS);
    expect(screen.getByRole('alert')).toHaveTextContent('L’accesso non è stato completato');
    expect(screen.getByRole('button', { name: 'Collega' })).toBeEnabled();
    getOnlineState.mockClear();
    await tick(ONLINE_POLL_MS * 5);
    expect(getOnlineState).not.toHaveBeenCalled();
  });

  it('keeps polling through a read that fails', async () => {
    const onConnected = vi.fn();
    render(<ConnectOnlinePanel onConnected={onConnected} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    getOnlineState.mockRejectedValueOnce(new Error('down'));
    await tick(ONLINE_POLL_MS);
    expect(screen.getByRole('status')).toHaveTextContent('Completa l’accesso nel browser…');
    getOnlineState.mockResolvedValue(IN);
    await tick(ONLINE_POLL_MS);
    expect(screen.getByRole('status')).toHaveTextContent('Collegato a LexCraft online');
  });

  it('says so, with the button kept, when the request cannot be made', async () => {
    requestOnlineSignIn.mockRejectedValue({ status: 500, message: 'x' });
    render(<ConnectOnlinePanel onConnected={vi.fn()} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    expect(screen.getByRole('alert')).toHaveTextContent('Non sono riuscito ad avviare l’accesso');
    expect(screen.getByRole('button', { name: 'Collega' })).toBeEnabled();
  });

  it('says this copy has no online link on a 409 online_unavailable, with no button', async () => {
    requestOnlineSignIn.mockRejectedValue({ status: 409, data: { code: 'online_unavailable' } });
    render(<ConnectOnlinePanel onConnected={vi.fn()} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    expect(screen.getByRole('alert')).toHaveTextContent('non ha un collegamento online');
    expect(screen.queryByRole('button', { name: 'Collega' })).toBeNull();
  });

  it('stops polling when the page is left', async () => {
    const view = render(<ConnectOnlinePanel onConnected={vi.fn()} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    view.unmount();
    getOnlineState.mockClear();
    await tick(ONLINE_POLL_MS * 5);
    expect(getOnlineState).not.toHaveBeenCalled();
  });
});
