import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const getOnlineState = vi.fn();
const requestOnlineSignIn = vi.fn();
const getLocalChoices = vi.fn();
const openSourcesChoice = vi.fn();
vi.mock('../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/localOnline')>()),
  getOnlineState: (...args: unknown[]) => getOnlineState(...args),
  requestOnlineSignIn: (...args: unknown[]) => requestOnlineSignIn(...args),
  getLocalChoices: (...args: unknown[]) => getLocalChoices(...args),
  openSourcesChoice: (...args: unknown[]) => openSourcesChoice(...args),
}));

import { GlosseReconnect } from './GlosseReconnect';
import { ONLINE_POLL_MS } from '../../hooks/useOnlineSignIn';

const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  getOnlineState.mockReset();
  requestOnlineSignIn.mockReset().mockResolvedValue(undefined);
  getLocalChoices.mockReset().mockResolvedValue({ sources: 'online', glosse: 'on' });
  openSourcesChoice.mockReset().mockResolvedValue(undefined);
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
    ['no online origin is configured', { available: false, signedIn: false, glosse: false }],
    ['the route is absent (the web online: 404)', null],
  ])('draws nothing when %s', async (_name, state) => {
    getOnlineState.mockResolvedValue(state);
    const { container } = render(<GlosseReconnect onReconnected={vi.fn()} />);
    await settle();
    expect(container).toBeEmptyDOMElement();
  });

  // T201 (the owner, 17/12: «serve comunque un modo per connettere il profilo locale a quello lexcraft web»).
  it('not signed in: offers to connect the account, saying the practices stay here, and reads the glosse once connected', async () => {
    getOnlineState.mockResolvedValue({ available: true, signedIn: false, glosse: false });
    const onReconnected = vi.fn();
    render(<GlosseReconnect onReconnected={onReconnected} />);
    await settle();
    expect(screen.getByText(/Collega il tuo account LexCraft per vedere le glosse della comunità/)).toHaveTextContent('Le tue pratiche restano su questo computer.');
    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    expect(requestOnlineSignIn).toHaveBeenCalledTimes(1);
    getOnlineState.mockResolvedValue({ available: true, signedIn: true, glosse: true });
    await tick(ONLINE_POLL_MS);
    expect(onReconnected).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['turned off', { sources: 'online', glosse: 'off' }, { available: true, signedIn: false, glosse: false }],
    ['not chosen while the sources are read on the computer', { sources: 'local', glosse: 'unset' }, { available: true, signedIn: false, glosse: false }],
    ['turned off, with an account that could read them', { sources: 'online', glosse: 'off' }, { available: true, signedIn: true, glosse: true }],
  ])('with the glosse %s at first start: says so and leads to «Fonti e dati…», never to a sign-in', async (_name, choices, state) => {
    getOnlineState.mockResolvedValue(state);
    getLocalChoices.mockResolvedValue(choices);
    render(<GlosseReconnect onReconnected={vi.fn()} />);
    await settle();
    expect(screen.getByText(/Hai scelto di non leggere le glosse della comunità|Non hai ancora scelto di leggere le glosse della comunità/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Collega' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Fonti e dati…' }));
    await settle();
    expect(openSourcesChoice).toHaveBeenCalledTimes(1);
  });

  it('connecting an account without the glosse\' scope stops waiting once connected, and the panel reads again', async () => {
    getOnlineState.mockResolvedValue({ available: true, signedIn: false, glosse: false });
    const onReconnected = vi.fn();
    render(<GlosseReconnect onReconnected={onReconnected} />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await settle();
    getOnlineState.mockResolvedValue({ available: true, signedIn: true, glosse: false });
    await tick(ONLINE_POLL_MS);
    expect(onReconnected).toHaveBeenCalledTimes(1);
  });

  it('draws nothing until the choices are read', async () => {
    getOnlineState.mockResolvedValue({ available: true, signedIn: false, glosse: false });
    getLocalChoices.mockReturnValue(new Promise(() => {}));
    const { container } = render(<GlosseReconnect onReconnected={vi.fn()} />);
    await settle();
    expect(container).toBeEmptyDOMElement();
  });

  it('with a core that does not say the choices: as before, a sign-in for an app not signed in', async () => {
    getOnlineState.mockResolvedValue({ available: true, signedIn: false, glosse: false });
    getLocalChoices.mockResolvedValue(null);
    render(<GlosseReconnect onReconnected={vi.fn()} />);
    await settle();
    expect(screen.getByRole('button', { name: 'Collega' })).toBeInTheDocument();
  });

  it('draws nothing when the state cannot be read', async () => {
    getOnlineState.mockRejectedValue(new Error('down'));
    const { container } = render(<GlosseReconnect onReconnected={vi.fn()} />);
    await settle();
    expect(container).toBeEmptyDOMElement();
  });
});
