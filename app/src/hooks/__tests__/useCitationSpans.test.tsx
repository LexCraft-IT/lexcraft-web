import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { legalFetch } = vi.hoisted(() => ({ legalFetch: vi.fn() }));
vi.mock('../../services/legalFetch', () => ({ legalFetch }));
import { useCitationSpans } from '../useCitationSpans';

const READ = { tipo_atto: 'codice penale', numero_atto: '1398', data: '1930-10-19', numero_articolo: '241' };
const says = (item: object, ok = true) => ({ ok, json: async () => ({ contract: 'citations/1', items: [item] }) });
const ready = { sha256: 'a', status: 'ready', region: { start: 0, end: 1 }, spans: [] };
const settle = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => { vi.useFakeTimers(); legalFetch.mockReset(); });
afterEach(() => vi.useRealTimers());

describe('useCitationSpans', () => {
  it('asks nothing for a text the core gave no fingerprint for', async () => {
    const { result } = renderHook(() => useCitationSpans(undefined, READ));
    await settle();
    expect(legalFetch).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
  });

  it('sends the fingerprint and the act being read, asks again while pending, and keeps the answer', async () => {
    legalFetch.mockResolvedValueOnce(says({ sha256: 'one', status: 'pending', retry_after_ms: 1500 })).mockResolvedValueOnce(says(ready));
    const { result, unmount } = renderHook(() => useCitationSpans('one', READ));
    await settle();
    expect(JSON.parse(legalFetch.mock.calls[0][1].body)).toEqual({
      contract: 'citations/1',
      items: [{ sha256: 'one', context: { surface: 'note', allegato: null, ...READ } }],
    });
    expect(result.current).toBeNull();
    await settle(1499);
    expect(legalFetch).toHaveBeenCalledTimes(1);
    await settle(1);
    expect(result.current).toEqual(ready);
    unmount();
    expect(renderHook(() => useCitationSpans('one', READ)).result.current).toEqual(ready);
    expect(legalFetch).toHaveBeenCalledTimes(2);
  });

  it('asks with the surface the core served the fingerprint for, and keeps the answers of the two apart', async () => {
    legalFetch.mockResolvedValue(says(ready));
    const note = renderHook(() => useCitationSpans('same', READ));
    await settle();
    const article = renderHook(() => useCitationSpans('same', READ, 'article'));
    await settle();
    expect(legalFetch).toHaveBeenCalledTimes(2);
    expect(legalFetch.mock.calls.map((c) => JSON.parse(c[1].body).items[0].context.surface)).toEqual(['note', 'article']);
    note.unmount();
    article.unmount();
    // Each is kept under its own key: asking again for either does not go to the core.
    renderHook(() => useCitationSpans('same', READ, 'article'));
    renderHook(() => useCitationSpans('same', READ));
    await settle();
    expect(legalFetch).toHaveBeenCalledTimes(2);
  });

  it('stops after a few tries, at any other status and at any failure', async () => {
    legalFetch.mockResolvedValue(says({ sha256: 'two', status: 'pending', retry_after_ms: 0 }));
    const slow = renderHook(() => useCitationSpans('two', READ));
    await settle(60_000);
    expect(legalFetch).toHaveBeenCalledTimes(5);
    slow.unmount();
    for (const answer of [says({ sha256: 'x', status: 'disabled' }), says({}, false)]) {
      legalFetch.mockReset().mockResolvedValue(answer);
      const { result, unmount } = renderHook(() => useCitationSpans('three', READ));
      await settle(60_000);
      expect([result.current, legalFetch.mock.calls.length]).toEqual([null, 1]);
      unmount();
    }
    legalFetch.mockReset().mockRejectedValue(new TypeError('rete'));
    const { result } = renderHook(() => useCitationSpans('four', READ));
    await settle(60_000);
    expect(result.current).toBeNull();
  });
});
