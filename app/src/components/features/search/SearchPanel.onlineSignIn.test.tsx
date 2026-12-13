import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const env = vi.hoisted(() => ({
  /** The status the source route answers, in order; the last one repeats. */
  answers: [] as Array<{ status: number; body: unknown } | 'article'>,
  calls: 0,
}));

vi.mock('../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true, isDesktopViewport: () => true }));
vi.mock('./ArticleTabContent', () => ({
  ArticleTabContent: ({ data }: { data: { norma_data: { numero_articolo: string } } }) => <div data-testid="reader">art. {data.norma_data.numero_articolo}</div>,
}));
vi.mock('./TreeViewPanel', () => ({ TreeViewPanel: () => null }));
vi.mock('../workspace/ArticleNavigation', () => ({ ArticleNavigation: () => null }));
vi.mock('../workspace/LazyStudyMode', () => ({ LazyStudyMode: () => null }));
vi.mock('../../../utils/actStructureCache', () => ({ fetchActTree: () => Promise.resolve([]), fetchActRubriche: () => Promise.resolve({}) }));
vi.mock('../../../services/historyService', () => ({ addToHistory: vi.fn().mockResolvedValue(undefined), getHistory: vi.fn().mockResolvedValue([]) }));
// The panel's own behaviour is ConnectOnlinePanel.test.tsx's: here, that it stands where the error would, and that
// «connected» runs the search that failed again.
vi.mock('../../../features/onlineAccess/ConnectOnlinePanel', () => ({
  ConnectOnlinePanel: ({ onConnected }: { onConnected: () => void }) => (
    <div role="region" aria-label="Collega LexCraft online">
      <button type="button" onClick={onConnected}>Collegato</button>
    </div>
  ),
}));
vi.mock('../../../services/legalFetch', () => ({
  legalFetch: async () => {
    const answer = env.answers[Math.min(env.calls, env.answers.length - 1)];
    env.calls += 1;
    if (answer === 'article') {
      const CC = { tipo_atto: 'codice civile', data: '1942-03-16', numero_atto: '262', url: 'urn:nir:stato:regio.decreto:1942-03-16;262' };
      return new Response(JSON.stringify({ article_text: 'Art. 2043\nTesto.', norma_data: { ...CC, numero_articolo: '2043' } }) + '\n');
    }
    return new Response(JSON.stringify(answer.body), { status: answer.status, headers: { 'content-type': 'application/json' } });
  },
}));

import { appStore } from '../../../store/useAppStore';
import { SearchPanel } from './SearchPanel';

const SIGN_IN = { status: 503, body: { detail: 'Per cercare, accedi a LexCraft online…', code: 'online_sign_in' } };
const search = { act_type: 'codice civile', act_number: '', date: '', article: '2043', version: 'vigente' as const };

beforeEach(() => {
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
  env.calls = 0;
  env.answers = [];
  appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, searchTrigger: null, searchQueue: [], pendingDecision: null });
});
afterEach(() => vi.restoreAllMocks());

describe('SearchPanel in the desktop app, not signed in to LexCraft online (G-659)', () => {
  it('shows the «Collega» panel in place of the error, and searches again by itself once connected', async () => {
    env.answers = [SIGN_IN, 'article'];
    render(<MemoryRouter><SearchPanel /></MemoryRouter>);
    act(() => { appStore.getState().triggerSearch(search); });

    const panel = await screen.findByRole('region', { name: 'Collega LexCraft online' });
    expect(screen.queryByText('La fonte non risponde')).toBeNull();
    expect(screen.queryByTestId('reader')).toBeNull();
    expect(env.calls).toBe(1);

    fireEvent.click(panel.querySelector('button')!);
    expect(await screen.findByTestId('reader')).toHaveTextContent('art. 2043');
    expect(env.calls).toBe(2);
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Collega LexCraft online' })).toBeNull());
  });

  it('says the app’s own reason for a 503 that is not online_sign_in (T172, C2)', async () => {
    env.answers = [{ status: 503, body: { detail: 'Per questo testo serve la rete.', code: 'network_needed' } }];
    render(<MemoryRouter><SearchPanel /></MemoryRouter>);
    act(() => { appStore.getState().triggerSearch(search); });
    expect(await screen.findByText('Serve la rete')).toBeInTheDocument();
    expect(screen.getByText('Per questo testo serve la rete.')).toBeInTheDocument();
    expect(screen.queryByText('Errore nella richiesta')).toBeNull();
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Collega LexCraft online' })).toBeNull();
  });
});
