import { act, renderHook } from '@testing-library/react';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { legalFetch } = vi.hoisted(() => ({ legalFetch: vi.fn() }));
vi.mock('../../services/legalFetch', () => ({ legalFetch }));
import { resetCommunityCitationSpansForTests, useCommunityCitationSpans } from '../useCommunityCitationSpans';

// The core registered each text when it was written: the web asks by the SHA-256 of the UTF-8 bytes, as the contract says.
const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const says = (items: object[]) => ({ ok: true, json: async () => ({ contract: 'citations/1', items }) });
const ready = (text: string) => ({ sha256: sha(text), status: 'ready', region: { start: 0, end: text.length }, spans: [] });
const sent = (call: number) => JSON.parse(legalFetch.mock.calls[call][1].body);
const item = (text: string) => ({ sha256: sha(text), context: { surface: 'community' } });

// Web Crypto's digest runs off the main thread, so how many turns of the loop it takes depends on the runner's load.
// The tests compute the same SHA-256 with Node's, answered at once: the hook's waits are then the only clock, and
// only they are faked.
const digest = async (algorithm: AlgorithmIdentifier, data: BufferSource) => {
  if (algorithm !== 'SHA-256') throw new Error(`unexpected digest ${String(algorithm)}`);
  const bytes = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);
  const hash = createHash('sha256').update(bytes).digest();
  return hash.buffer.slice(hash.byteOffset, hash.byteOffset + hash.byteLength);
};
beforeEach(() => {
  resetCommunityCitationSpansForTests();
  vi.spyOn(crypto.subtle, 'digest').mockImplementation(digest);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  legalFetch.mockReset();
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

/** Lets the fingerprints and the answers land (promises only, so a few turns are enough), then the fake clock by `ms`. */
async function settle(ms = 0) {
  for (let i = 0; i < 20; i += 1) await act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
  if (ms > 0) await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  for (let i = 0; i < 20; i += 1) await act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
}

describe('useCommunityCitationSpans', () => {
  it('asks nothing with no text, or only blank ones', async () => {
    const { result } = renderHook(() => useCommunityCitationSpans([]));
    renderHook(() => useCommunityCitationSpans(['', '  \n ']));
    await settle();
    expect(legalFetch).not.toHaveBeenCalled();
    expect(result.current.size).toBe(0);
  });

  it('asks every text in one request, by its fingerprint, with the surface community and no act', async () => {
    const texts = ['La prima glossa, art. 2043 c.c.', 'La seconda, con à e un’apostrofe', 'La prima glossa, art. 2043 c.c.'];
    legalFetch.mockResolvedValueOnce(says([ready(texts[0]), ready(texts[1])]));
    const { result } = renderHook(() => useCommunityCitationSpans(texts));
    await settle();
    expect(legalFetch).toHaveBeenCalledTimes(1);
    expect(legalFetch.mock.calls[0][0]).toBe('/extract_citations_spans');
    expect(sent(0)).toEqual({ contract: 'citations/1', items: [item(texts[0]), item(texts[1])] });
    expect(result.current.get(texts[0])).toEqual(ready(texts[0]));
    expect(result.current.get(texts[1])).toEqual(ready(texts[1]));
  });

  it('computes the fingerprint the core registered: the contract example’s own', async () => {
    const text = "Secondo me l'art. 2043 c.c. basta; vedi anche l'art. 7 e la sentenza Cass. civ., Sez. III, n. 1234/2020.";
    expect(sha(text)).toBe('5a9c42d292eddcc5f101a043c3e554fa46ebd6d4d7b65ab15544ada0b6339f58');
    legalFetch.mockResolvedValueOnce(says([]));
    renderHook(() => useCommunityCitationSpans([text]));
    await settle();
    expect(sent(0).items).toEqual([{ sha256: '5a9c42d292eddcc5f101a043c3e554fa46ebd6d4d7b65ab15544ada0b6339f58', context: { surface: 'community' } }]);
  });

  it('sends more than the contract’s 50 items as several requests of at most 50', async () => {
    const texts = Array.from({ length: 120 }, (_, i) => `glossa numero ${i}`);
    legalFetch.mockImplementation(async (_url: string, init: { body: string }) => says(JSON.parse(init.body).items.map((i: { sha256: string }) => ({ sha256: i.sha256, status: 'disabled' }))));
    renderHook(() => useCommunityCitationSpans(texts));
    await settle();
    expect(legalFetch.mock.calls.map((_, i) => sent(i).items.length)).toEqual([50, 50, 20]);
  });

  it('asks again only for the texts still pending, and matches the answers by their fingerprint', async () => {
    const [a, b] = ['pending until later', 'ready at once'];
    legalFetch
      // The core does not keep the order, and one text is still being read.
      .mockResolvedValueOnce(says([{ sha256: sha(a), status: 'pending', retry_after_ms: 1000 }, ready(b)]))
      .mockResolvedValueOnce(says([ready(a)]));
    const { result } = renderHook(() => useCommunityCitationSpans([a, b]));
    await settle();
    expect([...result.current.keys()]).toEqual([b]);
    await settle(1000);
    expect(sent(1)).toEqual({ contract: 'citations/1', items: [item(a)] });
    expect([...result.current.keys()].sort()).toEqual([a, b].sort());
  });

  it('keeps an answer by its fingerprint: the same text asked for elsewhere asks nothing', async () => {
    const text = 'una glossa già letta';
    legalFetch.mockResolvedValueOnce(says([ready(text)]));
    const first = renderHook(() => useCommunityCitationSpans([text]));
    await settle();
    first.unmount();
    const again = renderHook(() => useCommunityCitationSpans([text]));
    await settle();
    expect(legalFetch).toHaveBeenCalledTimes(1);
    expect(again.result.current.get(text)).toEqual(ready(text));
  });

  it('the same texts in a new array ask nothing again', async () => {
    legalFetch.mockResolvedValue(says([{ sha256: sha('stesso testo'), status: 'disabled' }]));
    const { rerender } = renderHook(({ texts }) => useCommunityCitationSpans(texts), { initialProps: { texts: ['stesso testo'] } });
    await settle();
    rerender({ texts: ['stesso testo'] });
    await settle();
    expect(legalFetch).toHaveBeenCalledTimes(1);
  });

  it('stops after a few tries, at any other status and at any failure: nothing, and the text is shown as it is', async () => {
    legalFetch.mockResolvedValue(says([{ sha256: sha('lenta'), status: 'pending', retry_after_ms: 0 }]));
    const slow = renderHook(() => useCommunityCitationSpans(['lenta']));
    await settle();
    for (let i = 0; i < 6; i += 1) await settle(5000);
    expect(legalFetch).toHaveBeenCalledTimes(5);
    expect(slow.result.current.size).toBe(0);
    slow.unmount();
    for (const [text, answer] of [['spenta', says([{ sha256: sha('spenta'), status: 'disabled' }])], ['rifiutata', { ok: false, json: async () => ({}) }]] as const) {
      legalFetch.mockReset().mockResolvedValue(answer);
      const { result, unmount } = renderHook(() => useCommunityCitationSpans([text]));
      await settle(60_000);
      expect([result.current.size, legalFetch.mock.calls.length]).toEqual([0, 1]);
      unmount();
    }
    legalFetch.mockReset().mockRejectedValue(new TypeError('rete'));
    const { result } = renderHook(() => useCommunityCitationSpans(['senza rete']));
    await settle(60_000);
    expect(result.current.size).toBe(0);
  });

  it('a text the core does not know yet (just saved: it is registered in the background) is asked once more after a few seconds', async () => {
    const text = 'appena salvata';
    legalFetch
      .mockResolvedValueOnce(says([{ sha256: sha(text), status: 'unknown' }]))
      .mockResolvedValueOnce(says([ready(text)]));
    const { result } = renderHook(() => useCommunityCitationSpans([text]));
    await settle();
    expect([legalFetch.mock.calls.length, result.current.size]).toEqual([1, 0]);
    await settle(2900);
    expect(legalFetch).toHaveBeenCalledTimes(1);
    await settle(200);
    expect(sent(1)).toEqual({ contract: 'citations/1', items: [item(text)] });
    expect(result.current.get(text)).toEqual(ready(text));
  });

  it('a text that is still unknown at the second answer is asked no more: it is shown as it is', async () => {
    const text = 'mai letta';
    legalFetch.mockResolvedValue(says([{ sha256: sha(text), status: 'unknown' }]));
    const { result } = renderHook(() => useCommunityCitationSpans([text]));
    await settle(60_000);
    expect([legalFetch.mock.calls.length, result.current.size]).toEqual([2, 0]);
  });

  it('a request that fails costs only its own texts: the others of the 120 are answered', async () => {
    const texts = Array.from({ length: 120 }, (_, i) => `testo del lotto ${i}`);
    legalFetch.mockImplementation(async (_url: string, init: { body: string }) => {
      const items = JSON.parse(init.body).items as { sha256: string }[];
      // The second request (items 50 to 99) goes down with the network.
      if (items[0].sha256 === sha(texts[50])) throw new TypeError('rete');
      return says(items.map((i) => ({ sha256: i.sha256, status: 'ready', region: { start: 0, end: 1 }, spans: [] })));
    });
    const { result } = renderHook(() => useCommunityCitationSpans(texts));
    await settle();
    expect(legalFetch).toHaveBeenCalledTimes(3);
    expect(texts.filter((text) => result.current.has(text))).toEqual([...texts.slice(0, 50), ...texts.slice(100)]);
  });

  it('shows the texts as they are where there is no Web Crypto', async () => {
    const real = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    try {
      const { result } = renderHook(() => useCommunityCitationSpans(['senza cifratura']));
      await settle();
      expect([legalFetch.mock.calls.length, result.current.size]).toEqual([0, 0]);
    } finally {
      Object.defineProperty(globalThis, 'crypto', real);
    }
  });
});
