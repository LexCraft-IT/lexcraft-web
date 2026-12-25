import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appStore } from '../useAppStore';
import { BENCH_LIFETIME_MS, keepBench, takeBench } from '../readingBench';
import { claimBrowserFor, forgetUserData, OWNER_KEY } from '../../services/sessionEnd';
import '../../services/userDataReset';
import { L24, article } from '../../utils/__fixtures__/savedWorkspaces';

const KEY = 'lexcraft.ricerca.aperta';
const s = () => appStore.getState();
/** The page goes and comes back: what is in memory is lost, then the store reads the browser again. */
async function reload() {
  window.dispatchEvent(new Event('pagehide'));
  appStore.setState({ practices: [], activePracticeId: null });
  await appStore.persist.rehydrate();
}
const articles = () => s().practices.flatMap((p) => p.acts.flatMap((a) => a.articles.map((x) => x.norma_data.numero_articolo)));

beforeEach(() => {
  sessionStorage.removeItem(KEY);
  localStorage.setItem(OWNER_KEY, 'user-1');
  appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null, corpusPracticesPending: false });
});
afterEach(() => {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(OWNER_KEY);
  vi.restoreAllMocks();
});

describe('the readings open in the Ricerca', () => {
  it('come back after a reload, every article, and nothing is asked of the reader', async () => {
    s().addArticlesToPractice(null, L24, [article(L24, '5'), article(L24, '7')]);
    const active = s().activePracticeId;
    await reload();
    expect(articles()).toEqual(['5', '7']);
    expect(s().activePracticeId).toBe(active);
    expect(s().corpusPracticesPending).toBe(false);
    expect(sessionStorage.getItem(KEY)).toBeNull(); // read once
  });

  it('leave nothing when all was closed, at a sign-out, or with nobody signed in', async () => {
    s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    forgetUserData();
    await reload();
    expect(s().practices).toEqual([]);
    s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('are never another person\'s, nor of another day', () => {
    s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    keepBench(s().practices, null);
    localStorage.setItem(OWNER_KEY, 'user-2');
    expect(takeBench()).toBeNull();
    localStorage.setItem(OWNER_KEY, 'user-1');
    keepBench(s().practices, null);
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + BENCH_LIFETIME_MS + 1);
    expect(takeBench()).toBeNull();
  });

  it('go with the first person when someone else signs in on this tab', async () => {
    s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    window.dispatchEvent(new Event('pagehide'));
    claimBrowserFor('user-2', { signIn: true });
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(s().practices).toEqual([]);
  });

  it('a storage that refuses them breaks nothing', () => {
    s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('sessionStorage', { setItem: () => { throw new Error('full'); }, getItem: () => null, removeItem: () => {} });
    expect(() => keepBench(s().practices, null)).not.toThrow();
    vi.unstubAllGlobals();
    expect(warn).toHaveBeenCalled();
  });
});
