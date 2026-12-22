import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../services/api';
import { _resetPublishingForTests, ensurePublishing, publishFailure, withdrawPublish } from '../../services/communityPublish';
import { CommunityPublishHost } from './CommunityPublishHost';

/** In the desktop app, what is missing to publish in the community and the way there (G-850, core spec §3.2). */
const READY = { state: 'ready', name: 'Avv. Prova', glossa: null, reply: null };
let answers: Record<string, unknown>;
let posted: string[];

beforeEach(() => {
  _resetPublishingForTests();
  posted = [];
  answers = { '/local/community': READY };
  vi.spyOn(apiClient, 'get').mockImplementation((url: string) => Promise.resolve({ data: answers[url] }) as never);
  vi.spyOn(apiClient, 'post').mockImplementation((url: string) => { posted.push(url); return Promise.resolve({ data: { confirmed: true } }) as never; });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('CommunityPublishHost', () => {
  it('shows nothing when the app may publish, and asks once', async () => {
    render(<CommunityPublishHost />);
    expect(await ensurePublishing()).toEqual({ name: 'Avv. Prova', glossa: null, reply: null });
    await ensurePublishing();
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each([
    ['online_sign_in', 'Per pubblicare nella comunità collega il tuo account LexCraft. Le tue pratiche restano su questo computer.', 'Collega', '/local/community/allow'],
    ['community_write_required', 'Per pubblicare da questo computer serve il tuo permesso. Si dà una volta sola, nella pagina che si apre nel browser.', 'Continua nel browser', '/local/community/allow'],
    ['glosse_off', 'Hai scelto di non leggere le glosse della comunità: per pubblicare devi prima riattivarle in Fonti e dati.', 'Fonti e dati…', '/local/sources/choose'],
  ])('%s: the approved words, and the button that leads there', async (state, words, button, path) => {
    answers['/local/community'] = { state };
    render(<CommunityPublishHost />);
    let asked!: Promise<unknown>;
    act(() => { asked = ensurePublishing(); });
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(posted).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: button }));
    await waitFor(() => expect(posted).toEqual([path]));
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(await asked).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('cancelled while the browser is being asked for: a late refusal opens nothing, and the next question starts clean', async () => {
    answers['/local/community'] = { state: 'community_write_required' };
    let refuse!: (error: unknown) => void;
    vi.mocked(apiClient.post).mockReturnValue(new Promise((_resolve, reject) => { refuse = reject; }) as never);
    render(<CommunityPublishHost />);
    let asked!: Promise<unknown>;
    act(() => { asked = ensurePublishing(); });
    fireEvent.click(await screen.findByRole('button', { name: 'Continua nel browser' }));
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(await asked).toBeNull();
    await act(async () => refuse({ data: { code: 'network_needed' } }));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { void ensurePublishing(); });
    expect(await screen.findByRole('button', { name: 'Continua nel browser' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('goes on by itself once the permission is there; connected without the box, it says so', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    answers = { '/local/community': { state: 'online_sign_in' }, '/local/online': { available: true, signedIn: false, glosse: false } };
    render(<CommunityPublishHost />);
    let asked!: Promise<unknown>;
    act(() => { asked = ensurePublishing(); });
    fireEvent.click(await screen.findByRole('button', { name: 'Collega' }));
    await screen.findByRole('button', { name: 'Riapri il browser' });
    answers = { '/local/community': { state: 'community_write_required' }, '/local/online': { available: true, signedIn: true, glosse: true, publish: false } };
    await act(() => vi.advanceTimersByTimeAsync(2100));
    fireEvent.click(await screen.findByRole('button', { name: 'Continua nel browser' }));
    await screen.findByRole('button', { name: 'Riapri il browser' });
    answers = { '/local/community': READY, '/local/online': { available: true, signedIn: true, glosse: true, publish: true } };
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(await asked).toMatchObject({ name: 'Avv. Prova' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('what the page remembers of the permission', () => {
  it('goes with a withdrawal and with a refusal, not with a missing network', async () => {
    await ensurePublishing();
    expect(publishFailure({ message: 'Non pubblicata: manca la rete.', data: { code: 'network_needed' } })).toBe('Non pubblicata: manca la rete.');
    await ensurePublishing();
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledTimes(1);
    publishFailure({ message: 'x', data: { code: 'community_write_required' } });
    await ensurePublishing();
    await withdrawPublish();
    await ensurePublishing();
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledTimes(3);
    expect(publishFailure({ message: 'x', data: { error: 'real_name_required' } })).toBeNull();
  });
});
