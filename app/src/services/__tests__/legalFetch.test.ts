import { beforeEach, describe, expect, it, vi } from 'vitest';

const handleUnauthenticated = vi.fn();
vi.mock('../api', () => ({
  WEB_CLIENT_HEADER: 'X-VisuaLex-Client',
  handleUnauthenticated: () => handleUnauthenticated(),
}));

import { legalFetch } from '../legalFetch';

const fetchMock = vi.fn();
const answer = (status: number) => ({ ok: status < 400, status }) as Response;

beforeEach(() => {
  fetchMock.mockReset();
  handleUnauthenticated.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

// A.1: the session is the cookie the browser sends by itself; no token is ever added.
describe('legalFetch — the session cookie and the web header', () => {
  it('sends a read with the caller’s own init untouched, and no Authorization', async () => {
    fetchMock.mockResolvedValue(answer(200));
    const init = { headers: { Accept: 'application/json' } };

    await legalFetch('/fetch_tree', init);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/fetch_tree', init);
  });

  it('adds the web header to a write and keeps everything else of the init', async () => {
    fetchMock.mockResolvedValue(answer(200));
    const signal = new AbortController().signal;

    await legalFetch('/fetch_article_text', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"a":1}', signal });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init).toMatchObject({ method: 'POST', body: '{"a":1}', signal });
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', 'X-VisuaLex-Client': 'web' });
  });

  it('adds it when there were no headers, and to headers given as a Headers object or as pairs', async () => {
    fetchMock.mockResolvedValue(answer(200));

    await legalFetch('/export_pdf', { method: 'POST' });
    await legalFetch('/export_pdf', { method: 'POST', headers: new Headers({ 'Content-Type': 'application/json' }) });
    await legalFetch('/export_pdf', { method: 'POST', headers: [['Content-Type', 'application/json'], ['x-visualex-client', 'old']] });

    const headers = fetchMock.mock.calls.map(([, init]) => (init as RequestInit).headers);
    expect(headers[0]).toEqual({ 'X-VisuaLex-Client': 'web' });
    expect((headers[1] as Headers).get('X-VisuaLex-Client')).toBe('web');
    expect((headers[1] as Headers).get('Content-Type')).toBe('application/json');
    expect(headers[2]).toEqual([['Content-Type', 'application/json'], ['X-VisuaLex-Client', 'web']]);
  });

  it('never adds an Authorization header', async () => {
    fetchMock.mockResolvedValue(answer(200));
    await legalFetch('/fetch_article_text', { method: 'POST', body: '{}' });
    const headers = (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(Object.keys(headers).map((name) => name.toLowerCase())).not.toContain('authorization');
  });

  it('ends the session on a 401, once, and hands the answer back', async () => {
    fetchMock.mockResolvedValue(answer(401));
    const response = await legalFetch('/fetch_article_text', { method: 'POST', body: '{}' });
    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(handleUnauthenticated).toHaveBeenCalledTimes(1);
  });

  it.each([403, 429, 500, 503])('keeps the session on a %s', async (status) => {
    fetchMock.mockResolvedValue(answer(status));
    await legalFetch('/fetch_article_text', { method: 'POST', body: '{}' });
    expect(handleUnauthenticated).not.toHaveBeenCalled();
  });

  it('lets an abort or a network failure through as fetch raises it, without ending the session', async () => {
    fetchMock.mockRejectedValue(new DOMException('aborted', 'AbortError'));
    await expect(legalFetch('/stream_article_text', { method: 'POST' })).rejects.toThrow('aborted');
    expect(handleUnauthenticated).not.toHaveBeenCalled();
  });
});
