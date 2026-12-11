import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const n = vi.hoisted(() => ({ notify: vi.fn(() => 7), closeNotification: vi.fn() }));
vi.mock('../components/ui/notifications/notifications', async (original) => ({
  ...(await original<typeof import('../components/ui/notifications/notifications')>()), ...n,
}));

import { appStore } from '../store/useAppStore';
import { isArticleInParts, LONG_ARTICLE_WORDS, startLongArticleWait } from './longArticleWait';
import { article } from './__fixtures__/savedWorkspaces';

const L296 = { tipo_atto: 'legge', numero_atto: '296', data: '2006-12-27' };

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  appStore.setState({ practices: [], activePracticeId: null });
});
afterEach(() => vi.useRealTimers());

describe('the notice of a long wait', () => {
  it('is said after three seconds, once, and goes with the text', () => {
    const end = startLongArticleWait(true);
    vi.advanceTimersByTime(2999);
    expect(n.notify).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(n.notify).toHaveBeenCalledExactlyOnceWith({ type: 'info', message: LONG_ARTICLE_WORDS, duration: 0 });
    expect(n.closeNotification).not.toHaveBeenCalled();
    end();
    end();
    expect(n.closeNotification).toHaveBeenCalledExactlyOnceWith(7, 'external');
  });

  it('is not said for a text that comes sooner, nor for an article not in parts', () => {
    startLongArticleWait(true)();
    startLongArticleWait(false);
    vi.advanceTimersByTime(10_000);
    expect(n.notify).not.toHaveBeenCalled();
    expect(n.closeNotification).not.toHaveBeenCalled();
  });

  it('is one for several reads, until the last has ended', () => {
    const [a, b] = [startLongArticleWait(true), startLongArticleWait(true)];
    vi.advanceTimersByTime(3000);
    expect(n.notify).toHaveBeenCalledTimes(1);
    a();
    expect(n.closeNotification).not.toHaveBeenCalled();
    b();
    expect(n.closeNotification).toHaveBeenCalledTimes(1);
  });
});

describe('an article known to be in parts', () => {
  const asked = { tipo_atto: 'Legge', numero_atto: '296', numero_articolo: '1' };

  it('by its part, or a comma past the hundredth', () => {
    expect(isArticleInParts({ ...asked, parte: '701-800' })).toBe(true);
    expect(isArticleInParts({ ...asked, comma: '773' })).toBe(true);
    expect(isArticleInParts({ ...asked, comma: '2' })).toBe(false);
    expect(isArticleInParts(asked)).toBe(false);
  });

  it('by a part of it on the table', () => {
    const id = appStore.getState().createPractice('P');
    appStore.getState().addArticlesToPractice(id, L296, [article(L296, '1', { parte: '701-800' })]);
    expect(isArticleInParts(asked)).toBe(true);
    expect(isArticleInParts({ ...asked, numero_articolo: '2' })).toBe(false);
    expect(isArticleInParts({ ...asked, numero_atto: '241' })).toBe(false);
  });
});
