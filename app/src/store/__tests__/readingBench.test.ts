import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appStore } from '../useAppStore';
import { keepBench, takeBench } from '../readingBench';
import { claimBrowserFor, forgetPagePersonForTests, forgetUserData, OWNER_KEY } from '../../services/sessionEnd';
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
  claimBrowserFor('user-1', { signIn: false });
  appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null, corpusPracticesPending: false });
});
afterEach(() => {
  sessionStorage.removeItem(KEY);
  forgetUserData();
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
    // References only: the text is read again, never shown as it was.
    expect(s().practices[0].acts[0].articles.every((a) => a.article_text === undefined && !a.validity)).toBe(true);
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

  it('survive a second reload made before the page knows its person', async () => {
    s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    window.dispatchEvent(new Event('pagehide'));
    // A new page: the browser's mark is there, `/auth/me` has not answered.
    forgetPagePersonForTests();
    await appStore.persist.rehydrate();
    await reload();
    expect(articles()).toEqual(['5']);
  });

  it('taken back for one person, are never kept in that name once someone else signed in on the page', async () => {
    s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    window.dispatchEvent(new Event('pagehide'));
    forgetPagePersonForTests();
    await appStore.persist.rehydrate(); // taken back for user-1, whose session had ended
    claimBrowserFor('user-2', { signIn: true });
    s().addArticlesToPractice(null, L24, [article(L24, '7')]);
    localStorage.setItem(OWNER_KEY, 'user-1'); // user-1 signs in on another tab: this one reloads
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('never pass to the person another tab has signed in meanwhile', () => {
    s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    // The other tab's `claimBrowserFor`: this page is still the first person's, the browser is not.
    localStorage.setItem(OWNER_KEY, 'user-2');
    window.dispatchEvent(new Event('pagehide'));
    expect(sessionStorage.getItem(KEY)).toBeNull();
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
