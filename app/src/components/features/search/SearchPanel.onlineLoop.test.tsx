import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// The real «Collega» panel under the real search, against an online server that keeps refusing: the search must not
// repeat itself by itself, however long it waits (G-659, review of #33).
const env = vi.hoisted(() => ({ calls: 0, signedIn: true }));
const requestOnlineSignIn = vi.hoisted(() => vi.fn());

vi.mock('../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true, isDesktopViewport: () => true }));
vi.mock('./ArticleTabContent', () => ({ ArticleTabContent: () => null }));
vi.mock('./TreeViewPanel', () => ({ TreeViewPanel: () => null }));
vi.mock('../workspace/ArticleNavigation', () => ({ ArticleNavigation: () => null }));
vi.mock('../workspace/LazyStudyMode', () => ({ LazyStudyMode: () => null }));
vi.mock('../../../utils/actStructureCache', () => ({ fetchActTree: () => Promise.resolve([]), fetchActRubriche: () => Promise.resolve({}) }));
vi.mock('../../../services/historyService', () => ({ addToHistory: vi.fn().mockResolvedValue(undefined), getHistory: vi.fn().mockResolvedValue([]) }));
vi.mock('../../../services/legalFetch', () => ({
  legalFetch: async () => {
    env.calls += 1;
    return new Response(JSON.stringify({ detail: 'Per cercare, accedi a LexCraft online…', code: 'online_sign_in' }), {
      status: 503,
      headers: { 'content-type': 'application/json' },
    });
  },
}));
vi.mock('../../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/localOnline')>()),
  getOnlineState: async () => ({ available: true, signedIn: env.signedIn, glosse: false }),
  requestOnlineSignIn: (...args: unknown[]) => requestOnlineSignIn(...args),
}));

import { appStore } from '../../../store/useAppStore';
import { SearchPanel } from './SearchPanel';

const search = { act_type: 'codice civile', act_number: '', date: '', article: '2043', version: 'vigente' as const };
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
  env.calls = 0;
  env.signedIn = true;
  requestOnlineSignIn.mockReset().mockResolvedValue(undefined);
  appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, searchTrigger: null, searchQueue: [], pendingDecision: null });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const start = async () => {
  render(<MemoryRouter><SearchPanel /></MemoryRouter>);
  act(() => { appStore.getState().triggerSearch(search); });
  await tick(0);
};

describe('SearchPanel with the real «Collega» panel, the online server refusing a token that looks valid', () => {
  it('already signed in: asks once, never repeats by itself, and «Riprova» searches once more', async () => {
    await start();
    expect(screen.getByRole('region', { name: 'Collega LexCraft online' })).toBeInTheDocument();
    expect(env.calls).toBe(1);

    await tick(10 * 60 * 1000);
    expect(env.calls).toBe(1);
    expect(requestOnlineSignIn).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await tick(0);
    expect(env.calls).toBe(2);
    // Refused again: the panel is back, and still waits for a hand.
    await tick(10 * 60 * 1000);
    expect(env.calls).toBe(2);
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument();
  });

  it('after «Collega» the search runs once when the sign-in is seen to be made, and no more if it is refused again', async () => {
    env.signedIn = false;
    await start();
    expect(env.calls).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'Collega' }));
    await tick(0);
    expect(requestOnlineSignIn).toHaveBeenCalledTimes(1);
    await tick(2000);
    expect(env.calls).toBe(1);

    env.signedIn = true; // the browser's sign-in is done
    await tick(2000);
    await tick(1300);
    expect(env.calls).toBe(2);

    // The online server refused the new token too: no third search, however long.
    await tick(10 * 60 * 1000);
    expect(env.calls).toBe(2);
    expect(screen.getByRole('button', { name: 'Riprova' })).toBeInTheDocument();
  });
});
