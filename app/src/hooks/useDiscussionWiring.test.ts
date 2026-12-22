import { act, renderHook, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDiscussionWiring } from './useDiscussionWiring';
import { articleDiscussionService } from '../services/articleDiscussionService';

vi.mock('../services/articleDiscussionService', () => ({
  articleDiscussionService: { listPassages: vi.fn() },
}));
vi.mock('../services/authService', () => ({ isSessionKnown: () => true, isAuthenticated: () => true }));

// Where the page runs: undefined until known, then the app or the web (G-679, D4).
const where = vi.hoisted(() => ({ answer: undefined as boolean | undefined, later: undefined as boolean | undefined }));
vi.mock('./useInDesktopApp', () => ({ useInDesktopApp: () => where.answer === true, useDesktopAppAnswer: () => where.answer, desktopAppAnswer: () => Promise.resolve(where.later) }));

const ensurePublishing = vi.hoisted(() => vi.fn());
vi.mock('../services/communityPublish', () => ({ ensurePublishing }));

const options = (normaKey: string) => ({
  anchor: { normaKey, articleId: '1453' },
  text: 'Il debitore che non esegue',
  plain: 'Il debitore che non esegue',
  enabled: true,
  contentRef: createRef<HTMLElement>(),
  onInvalidSelection: () => {},
});

describe('useDiscussionWiring: when the passages are asked for', () => {
  beforeEach(() => {
    vi.mocked(articleDiscussionService.listPassages).mockReset().mockResolvedValue([]);
  });

  it('on the web, at every article shown, as before', async () => {
    where.answer = false;
    renderHook(() => useDiscussionWiring(options('k-web')));
    await waitFor(() => expect(articleDiscussionService.listPassages).toHaveBeenCalledTimes(1));
  });

  it('before the page knows where it runs, never', async () => {
    where.answer = undefined;
    renderHook(() => useDiscussionWiring(options('k-unknown')));
    await act(async () => {});
    expect(articleDiscussionService.listPassages).not.toHaveBeenCalled();
  });

  it('in the desktop app, only once the panel is opened for that article, and again for the next one only when opened', async () => {
    where.answer = true;
    const { result, rerender } = renderHook((props: { key: string }) => useDiscussionWiring(options(props.key)), {
      initialProps: { key: 'k-app-1' },
    });
    await act(async () => {});
    expect(articleDiscussionService.listPassages).not.toHaveBeenCalled();

    act(() => result.current.toggle());
    await waitFor(() => expect(articleDiscussionService.listPassages).toHaveBeenCalledTimes(1));
    expect(articleDiscussionService.listPassages).toHaveBeenCalledWith({ normaKey: 'k-app-1', articleId: '1453' });

    // Closed again: the signs stay, nothing more is asked.
    act(() => result.current.panelProps.onClose());
    await act(async () => {});
    expect(articleDiscussionService.listPassages).toHaveBeenCalledTimes(1);

    // Another article: nothing until its panel is opened.
    rerender({ key: 'k-app-2' });
    await act(async () => {});
    expect(articleDiscussionService.listPassages).toHaveBeenCalledTimes(1);
  });
});

describe('useDiscussionWiring: «Discuti» in the desktop app (G-850)', () => {
  beforeEach(() => {
    vi.mocked(articleDiscussionService.listPassages).mockReset().mockResolvedValue([]);
    ensurePublishing.mockReset();
    where.answer = true;
  });

  it('without the permission opens nothing and asks LexCraft nothing about this article', async () => {
    ensurePublishing.mockResolvedValue(null);
    const { result } = renderHook(() => useDiscussionWiring(options('k-app')));
    await act(async () => result.current.popupDiscuss('debitore', 3));
    expect(ensurePublishing).toHaveBeenCalledTimes(1);
    expect(result.current.open).toBe(false);
    expect(articleDiscussionService.listPassages).not.toHaveBeenCalled();
  });

  it('with it opens the composer on the words chosen, however long the permission took', async () => {
    let give!: (writer: object) => void;
    ensurePublishing.mockReturnValue(new Promise((resolve) => { give = resolve; }));
    const { result } = renderHook(() => useDiscussionWiring(options('k-app')));
    await act(async () => result.current.popupDiscuss('debitore', 3));
    expect(result.current.open).toBe(false);
    await act(async () => give({ name: 'x', glossa: null, reply: null }));
    expect(result.current.open).toBe(true);
    expect(result.current.panelProps.draft?.passage).toMatchObject({ quote: 'debitore', start: 3 });
  });

  it('not known where it runs: only the web\'s answer opens it without the permission', async () => {
    where.answer = undefined;
    ensurePublishing.mockResolvedValue(null);
    for (const [later, opens, asked] of [[undefined, false, 1], [true, false, 2], [false, true, 2]] as const) {
      where.later = later;
      const { result, unmount } = renderHook(() => useDiscussionWiring(options('k')));
      await act(async () => result.current.popupDiscuss('debitore', 3));
      expect(result.current.open).toBe(opens);
      expect(ensurePublishing).toHaveBeenCalledTimes(asked);
      unmount();
    }
  });

  it('not on another article, opened meanwhile', async () => {
    let give!: (writer: object) => void;
    ensurePublishing.mockReturnValue(new Promise((resolve) => { give = resolve; }));
    const { result, rerender } = renderHook((props: { key: string }) => useDiscussionWiring(options(props.key)), { initialProps: { key: 'k-1' } });
    await act(async () => result.current.popupDiscuss('debitore', 3));
    rerender({ key: 'k-2' });
    await act(async () => give({ name: 'x', glossa: null, reply: null }));
    expect(result.current.open).toBe(false);
  });
});
