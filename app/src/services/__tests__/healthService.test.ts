import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('../legalFetch', () => ({ legalFetch: vi.fn() }));

import { legalFetch } from '../legalFetch';
import { cardSourcesAnswer, getHealthSnapshot } from '../healthService';

function answer(body: unknown, ok = true): Response {
  return { ok, status: ok ? 200 : 503, json: async () => body } as Response;
}

describe('getHealthSnapshot', () => {
  beforeEach(() => {
    vi.mocked(legalFetch).mockReset();
  });

  const read = async (sources: Record<string, string>, database = 'ok') => {
    const services = Object.fromEntries(Object.entries(sources).map(([key, status]) => [key, { status }]));
    vi.mocked(legalFetch).mockImplementation(async (url) =>
      String(url).startsWith('/api/')
        ? answer({ services: { database: { status: database } } }, database === 'ok')
        : answer({ services }, Object.values(sources).every((status) => status === 'ok')),
    );
    const snapshot = await getHealthSnapshot(new AbortController().signal);
    const [account, api] = snapshot.services;
    return { overall: snapshot.overall, account, api };
  };

  it.each([
    [{ normattiva: 'ok', eurlex: 'error' }, 'Atti UE: non rispondono in questo momento. Le norme italiane funzionano.'],
    [{ normattiva: 'error', eurlex: 'ok' }, 'Norme italiane: non rispondono in questo momento. Gli atti UE funzionano.'],
    [{ normattiva: 'error', eurlex: 'error' }, 'Norme italiane e atti UE: non rispondono in questo momento.'],
    // a source this version does not know, by its key
    [{ normattiva: 'ok', eurlex: 'error', altra: 'error' }, 'Atti UE e altra: non rispondono in questo momento. Le norme italiane funzionano.'],
  ])('says which source is missing and what works: %o', async (sources, sentence) => {
    const { overall, api } = await read(sources);
    expect([overall, api.state, api.detail]).toEqual(['degraded', 'degraded', sentence]);
    // no probe asks the judgments' sources: nothing may be said of them
    expect(api.detail).not.toMatch(/sentenz/i);
  });

  it('says nothing more when every source answers', async () => {
    const { overall, api } = await read({ normattiva: 'ok', eurlex: 'ok' });
    expect([overall, api.state, api.detail]).toEqual(['online', 'online', undefined]);
  });

  it('names the account\'s data when the database does not answer', async () => {
    const { account, api } = await read({ normattiva: 'ok', eurlex: 'ok' }, 'error');
    expect([account.state, account.detail]).toEqual(['degraded', 'I tuoi dati salvati: non rispondono in questo momento.']);
    expect(api.state).toBe('online');
  });
});

describe('cardSourcesAnswer', () => {
  beforeEach(() => {
    vi.mocked(legalFetch).mockReset();
  });

  it('is true only when Normattiva says ok, whatever the other sources say', async () => {
    vi.mocked(legalFetch).mockResolvedValue(answer({ services: { normattiva: { status: 'ok' }, eurlex: { status: 'error' } } }, false));
    expect(await cardSourcesAnswer(new AbortController().signal)).toBe(true);
    expect(legalFetch).toHaveBeenCalledWith('/health/detailed', expect.anything());

    vi.mocked(legalFetch).mockResolvedValue(answer({ services: { normattiva: { status: 'error' }, eurlex: { status: 'ok' } } }, false));
    expect(await cardSourcesAnswer(new AbortController().signal)).toBe(false);
  });

  it('is false for a body without the services, and when the probe cannot be reached', async () => {
    vi.mocked(legalFetch).mockResolvedValue(answer({ status: 'ok' }));
    expect(await cardSourcesAnswer(new AbortController().signal)).toBe(false);

    vi.mocked(legalFetch).mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await cardSourcesAnswer(new AbortController().signal)).toBe(false);
  });

  it('passes an abort on, so a view gone before the answer sets nothing', async () => {
    vi.mocked(legalFetch).mockRejectedValue(new DOMException('aborted', 'AbortError'));
    await expect(cardSourcesAnswer(new AbortController().signal)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
