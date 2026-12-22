import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const post = vi.fn();
vi.mock('./api', () => ({ apiClient: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }));

import { getOnlineState, isOnlineSignInResponse, isOnlineUnavailable, openOnWeb, requestOnlineSignIn } from './localOnline';

beforeEach(() => {
  get.mockReset();
  post.mockReset();
});

describe('localOnline', () => {
  it('reads the local server\'s state from /local/online', async () => {
    get.mockResolvedValue({ data: { available: true, signedIn: true, glosse: false } });
    await expect(getOnlineState()).resolves.toEqual({ available: true, signedIn: true, glosse: false, publishOffered: false, publish: false });
    expect(get).toHaveBeenCalledWith('/local/online');
  });

  it('says «absent» (null) on a 404, as the web online answers, and on a body that is not the state', async () => {
    get.mockRejectedValueOnce({ status: 404, message: 'Non trovato.' });
    await expect(getOnlineState()).resolves.toBeNull();
    get.mockResolvedValueOnce({ data: '<html></html>' });
    await expect(getOnlineState()).resolves.toBeNull();
  });

  it('throws any other failure', async () => {
    get.mockRejectedValue({ status: 500, message: 'x' });
    await expect(getOnlineState()).rejects.toMatchObject({ status: 500 });
  });

  it('asks the sign-in with a POST to /local/online/sign-in', async () => {
    post.mockResolvedValue({ status: 202, data: {} });
    await requestOnlineSignIn();
    expect(post).toHaveBeenCalledWith('/local/online/sign-in');
  });

  it('knows a 409 online_unavailable', () => {
    expect(isOnlineUnavailable({ status: 409, data: { code: 'online_unavailable' } })).toBe(true);
    expect(isOnlineUnavailable({ status: 409, data: { code: 'other' } })).toBe(false);
    expect(isOnlineUnavailable(null)).toBe(false);
  });

  it('recognises a source answer 503 online_sign_in, and leaves its body readable', async () => {
    const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    const sign = answer(503, { detail: 'Per cercare, accedi…', code: 'online_sign_in' });
    await expect(isOnlineSignInResponse(sign)).resolves.toBe(true);
    await expect(sign.json()).resolves.toMatchObject({ code: 'online_sign_in' });
    await expect(isOnlineSignInResponse(answer(503, { detail: 'Per questo testo serve la rete.', code: 'network_needed' }))).resolves.toBe(false);
    await expect(isOnlineSignInResponse(answer(500, { code: 'online_sign_in' }))).resolves.toBe(false);
    await expect(isOnlineSignInResponse(new Response('not json', { status: 503 }))).resolves.toBe(false);
  });
});

describe('openOnWeb', () => {
  it('asks the app to open a path of LexCraft online, as the browser writes it', async () => {
    post.mockResolvedValue({ data: {} });
    await openOnWeb('/forum/community?q=art.%202043');
    expect(post).toHaveBeenCalledWith('/local/online/open', { path: '/forum/community?q=art.%202043' });
  });

  it('encodes once more what is not printable ASCII, so the local server takes it', async () => {
    post.mockResolvedValue({ data: {} });
    await openOnWeb('/forum/città quiet');
    expect(post).toHaveBeenCalledWith('/local/online/open', { path: '/forum/citt%C3%A0%20quiet' });
    await openOnWeb('/?q=a\\b 😀');
    expect(post).toHaveBeenLastCalledWith('/local/online/open', { path: '/?q=a%5Cb%20%F0%9F%98%80' });
  });
});
