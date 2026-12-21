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
const where = vi.hoisted(() => ({ answer: undefined as boolean | undefined }));
vi.mock('./useInDesktopApp', () => ({ useInDesktopApp: () => where.answer === true, useDesktopAppAnswer: () => where.answer }));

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
