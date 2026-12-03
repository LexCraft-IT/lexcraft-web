import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const getOnlineState = vi.fn();
const requestOnlineSignIn = vi.fn();
vi.mock('../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/localOnline')>()),
  getOnlineState: (...args: unknown[]) => getOnlineState(...args),
  requestOnlineSignIn: (...args: unknown[]) => requestOnlineSignIn(...args),
}));

import { GlosseReconnect } from './GlosseReconnect';
import { ONLINE_POLL_MS } from '../../hooks/useOnlineSignIn';

const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  getOnlineState.mockReset();
  requestOnlineSignIn.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('GlosseReconnect', () => {
  it('signed in without the glosse: offers the link, signs in again and reads the glosse when they are in reach', async () => {
    getOnlineState.mockResolvedValue({ available: true, signedIn: true, glosse: false });
    const onReconnected = vi.fn();
    render(<GlosseReconnect onReconnected={onReconnected} />);
    await settle();

    fireEvent.click(screen.getByRole('button', { name: 'Ricollega LexCraft per leggerle qui' }));
    await settle();
    expect(requestOnlineSignIn).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Completa l’accesso nel browser…');

    // Signed in again but still no glosse: waiting goes on.
    await tick(ONLINE_POLL_MS);
    expect(onReconnected).not.toHaveBeenCalled();

    getOnlineState.mockResolvedValue({ available: true, signedIn: true, glosse: true });
    await tick(ONLINE_POLL_MS);
    expect(onReconnected).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the glosse are already in reach', { available: true, signedIn: true, glosse: true }],
    ['the app is not signed in (the search asks for that)', { available: true, signedIn: false, glosse: false }],
    ['no online origin is configured', { available: false, signedIn: false, glosse: false }],
    ['the route is absent (the web online: 404)', null],
  ])('draws nothing when %s', async (_name, state) => {
    getOnlineState.mockResolvedValue(state);
    const { container } = render(<GlosseReconnect onReconnected={vi.fn()} />);
    await settle();
    expect(container).toBeEmptyDOMElement();
  });

  it('draws nothing when the state cannot be read', async () => {
    getOnlineState.mockRejectedValue(new Error('down'));
    const { container } = render(<GlosseReconnect onReconnected={vi.fn()} />);
    await settle();
    expect(container).toBeEmptyDOMElement();
  });
});
