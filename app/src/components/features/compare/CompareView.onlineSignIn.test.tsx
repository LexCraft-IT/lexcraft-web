import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

// The desktop app, not yet signed in to LexCraft online (G-659): the compare window's own search shows the «Collega»
// panel in place of «Articolo non trovato».
const legalFetch = vi.hoisted(() => vi.fn());
vi.mock('../../../services/legalFetch', () => ({ legalFetch: (...args: unknown[]) => legalFetch(...args) }));
vi.mock('../../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/localOnline')>()),
  getOnlineState: async () => ({ available: true, signedIn: true, glosse: false }),
  requestOnlineSignIn: async () => undefined,
}));

import { CompareView } from './CompareView';
import { closeCompare, setCompareState } from '../../../hooks/useCompare';

beforeEach(() => {
  closeCompare();
  setCompareState({ isOpen: true });
  legalFetch.mockReset();
});
afterEach(() => {
  cleanup();
  closeCompare();
});

describe('CompareView searching in the desktop app not signed in to LexCraft online', () => {
  it('shows the «Collega» panel in place of the error, and «Riprova» searches again', async () => {
    legalFetch.mockImplementation(async () => new Response(JSON.stringify({ detail: 'x', code: 'online_sign_in' }), { status: 503, headers: { 'content-type': 'application/json' } }));
    render(<CompareView />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Cerca' })[0]);
    const field = screen.getAllByPlaceholderText(/es\. art 2043 cc/)[0];
    fireEvent.change(field, { target: { value: 'art 2043 cc' } });
    fireEvent.keyDown(field, { key: 'Enter' });

    expect(await screen.findByRole('region', { name: 'Collega LexCraft online' })).toBeInTheDocument();
    expect(screen.queryByText('Articolo non trovato')).toBeNull();
    expect(legalFetch).toHaveBeenCalledTimes(1);

    fireEvent.click(await screen.findByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(legalFetch).toHaveBeenCalledTimes(2));
  });

  it('keeps «Articolo non trovato» for any other failure', async () => {
    legalFetch.mockImplementation(async () => new Response('{}', { status: 404 }));
    render(<CompareView />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Cerca' })[0]);
    const field = screen.getAllByPlaceholderText(/es\. art 2043 cc/)[0];
    fireEvent.change(field, { target: { value: 'art 2043 cc' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(await screen.findByText('Articolo non trovato')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Collega LexCraft online' })).toBeNull();
  });
});

describe('CompareView with words that hold more than one citation', () => {
  it('shows each, searches none, and searches the one chosen', async () => {
    legalFetch.mockImplementation(async (path: string) => (path === '/parse_query'
      ? new Response(JSON.stringify({ recognized: false, parsed: null, ambiguous: [
        { parsed: { act_type: 'codice civile', article: '1129' }, display: 'c.c.' },
        { parsed: { act_type: 'legge', act_number: '220', date: '2012', article: '1129' }, display: 'l. n. 220 del 2012' },
      ] }), { status: 200 })
      : new Response('{}', { status: 404 })));
    render(<CompareView />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Cerca' })[0]);
    const field = screen.getAllByPlaceholderText(/es\. art 2043 cc/)[0];
    fireEvent.change(field, { target: { value: 'art. 1129 c.c. (l. 220/2012)' } });
    fireEvent.keyDown(field, { key: 'Enter' });

    fireEvent.click(await screen.findByRole('button', { name: 'art. 1129, c.c.' }));
    expect(legalFetch).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(legalFetch).toHaveBeenCalledTimes(2));
    expect(JSON.parse(legalFetch.mock.calls[1][1].body)).toMatchObject({ act_type: 'codice civile', article: '1129' });
  });
});
