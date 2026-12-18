import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { legalFetch } = vi.hoisted(() => ({ legalFetch: vi.fn() }));
vi.mock('../../services/legalFetch', () => ({ legalFetch }));
import { useDecisionCitationSpans } from '../useDecisionCitationSpans';

const sha = (c: string) => c.repeat(64);
const says = (items: object[]) => ({ ok: true, json: async () => ({ contract: 'citations/1', items }) });
const ready = (c: string) => ({ sha256: sha(c), status: 'ready', region: { start: 0, end: 1 }, spans: [] });
const settle = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const sent = (call: number) => JSON.parse(legalFetch.mock.calls[call][1].body);

beforeEach(() => { vi.useFakeTimers(); legalFetch.mockReset(); });
afterEach(() => vi.useRealTimers());

describe('useDecisionCitationSpans', () => {
  it('asks nothing for a decision the core gave no fingerprints for', async () => {
    const { result } = renderHook(() => useDecisionCitationSpans(undefined));
    await settle();
    expect(legalFetch).not.toHaveBeenCalled();
    expect(result.current).toEqual({});
  });

  it('asks every block in one request, with the surface decision and no act, and gives each its answer', async () => {
    legalFetch.mockResolvedValueOnce(says([ready('a'), ready('b'), ready('c')]));
    const { result } = renderHook(() => useDecisionCitationSpans({ epigrafe: sha('a'), motivazione: sha('b'), dispositivo: sha('c') }));
    await settle();
    expect(legalFetch).toHaveBeenCalledTimes(1);
    expect(sent(0)).toEqual({
      contract: 'citations/1',
      items: [sha('a'), sha('b'), sha('c')].map((sha256) => ({ sha256, context: { surface: 'decision' } })),
    });
    expect(result.current).toEqual({ epigrafe: ready('a'), motivazione: ready('b'), dispositivo: ready('c') });
  });

  it('asks again only for the blocks still pending, and matches the answers by their fingerprint', async () => {
    legalFetch
      // The core does not keep the order, and one block is still being read.
      .mockResolvedValueOnce(says([{ sha256: sha('e'), status: 'pending', retry_after_ms: 1000 }, ready('d')]))
      .mockResolvedValueOnce(says([ready('e')]));
    const { result } = renderHook(() => useDecisionCitationSpans({ epigrafe: sha('d'), motivazione: sha('e') }));
    await settle();
    expect(result.current).toEqual({ epigrafe: ready('d') });
    await settle(1000);
    expect(sent(1).items).toEqual([{ sha256: sha('e'), context: { surface: 'decision' } }]);
    expect(result.current).toEqual({ epigrafe: ready('d'), motivazione: ready('e') });
  });

  it('keeps an answer by its fingerprint: the same block elsewhere asks nothing', async () => {
    legalFetch.mockResolvedValueOnce(says([ready('f')]));
    const first = renderHook(() => useDecisionCitationSpans({ motivazione: sha('f') }));
    await settle();
    first.unmount();
    const again = renderHook(() => useDecisionCitationSpans({ dispositivo: sha('f') }));
    await settle();
    expect(legalFetch).toHaveBeenCalledTimes(1);
    expect(again.result.current).toEqual({ dispositivo: ready('f') });
  });

  it('stops after a few tries, at any other status and at any failure: nothing, and the parser stays', async () => {
    legalFetch.mockResolvedValue(says([{ sha256: sha('g'), status: 'pending', retry_after_ms: 0 }]));
    const slow = renderHook(() => useDecisionCitationSpans({ motivazione: sha('g') }));
    await settle(60_000);
    expect(legalFetch).toHaveBeenCalledTimes(5);
    expect(slow.result.current).toEqual({});
    slow.unmount();
    for (const answer of [says([{ sha256: sha('h'), status: 'disabled' }]), { ok: false, json: async () => ({}) }]) {
      legalFetch.mockReset().mockResolvedValue(answer);
      const { result, unmount } = renderHook(() => useDecisionCitationSpans({ motivazione: sha('h') }));
      await settle(60_000);
      expect([result.current, legalFetch.mock.calls.length]).toEqual([{}, 1]);
      unmount();
    }
    legalFetch.mockReset().mockRejectedValue(new TypeError('rete'));
    const { result } = renderHook(() => useDecisionCitationSpans({ motivazione: sha('i') }));
    await settle(60_000);
    expect(result.current).toEqual({});
  });
});
