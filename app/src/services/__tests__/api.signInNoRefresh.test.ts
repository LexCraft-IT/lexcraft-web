/**
 * A 401 from the sign-in or the sign-up is the answer to the credentials, not an expired session: it reaches the
 * form without a refresh and without a reload (LC14, A1). A 401 on any other route still starts the refresh.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios, { AxiosError } from 'axios';

vi.mock('../../components/ui/notifications/notifications', () => ({ notify: vi.fn() }));

import { memoryStorage } from '../../test/memoryStorage';
import { apiClient, PASSWORD_RULE_ERROR, TOO_MANY_REQUESTS_MESSAGE } from '../api';

const realLocation = window.location;

function answer(status: number, detail?: string) {
  apiClient.defaults.adapter = (config) => Promise.reject(new AxiosError('failed', undefined, config, null, {
    status, data: detail ? { detail } : {}, statusText: '', headers: {}, config,
  }));
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.stubGlobal('location', { pathname: '/login', search: '', hash: '', href: 'http://localhost/login' });
});

afterEach(() => {
  vi.stubGlobal('location', realLocation);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a 401 from /auth/login or /auth/register', () => {
  it.each(['/auth/login', '/auth/register'])('%s: no refresh, no reload, the Italian words reach the caller', async (url) => {
    const refresh = vi.spyOn(axios, 'post');
    answer(401, 'Invalid credentials');
    await expect(apiClient.post(url, { email: 'a@b.it', password: 'wrong' })).rejects.toMatchObject({
      status: 401,
      message: 'Email o password non corrette.',
    });
    expect(refresh).not.toHaveBeenCalled();
    expect(window.location.href).toBe('http://localhost/login');
    expect(localStorage.getItem('access_token')).toBeNull();
  });

  it('/auth/signup-status: a server without the route does not reload the sign-in page (G-874)', async () => {
    answer(401, 'Not authenticated');
    await expect(apiClient.get('/auth/signup-status')).rejects.toMatchObject({ status: 401 });
    expect(window.location.href).toBe('http://localhost/login');
  });

  it('the day’s limit of sign-ups keeps the server’s words (G-874)', async () => {
    apiClient.defaults.adapter = (config) => Promise.reject(new AxiosError('failed', undefined, config, null, {
      status: 429, data: { detail: 'Riprova domani.', error: 'signup_daily_limit' }, statusText: '', headers: { 'retry-after': '80000' }, config,
    }));
    await expect(apiClient.post('/auth/register', {})).rejects.toMatchObject({ status: 429, message: 'Riprova domani.' });
  });

  it('a 429 at sign-in says to retry in a while, in Italian', async () => {
    answer(429, 'Too many requests, please try again later');
    await expect(apiClient.post('/auth/login', {})).rejects.toMatchObject({ status: 429, message: TOO_MANY_REQUESTS_MESSAGE });
  });
});

describe('a weak password at sign-up (#463)', () => {
  // The server's words (apps/server: the register schema's regex, grouped by field in errorHandler's ZodError branch).
  const RULE = 'Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number';
  it.each([
    `Invalid request: password (${RULE})`,
    `Invalid request: password (Too small: expected string to have >=8 characters; ${RULE})`,
  ])('«%s» reaches the form in Italian', async (detail) => {
    answer(400, detail);
    await expect(apiClient.post('/auth/register', {})).rejects.toMatchObject({ status: 400, message: PASSWORD_RULE_ERROR });
  });
});

describe('a 401 on any other route (A.1: no refresh)', () => {
  it('ends the session: the sign-in page, and no refresh is asked', async () => {
    const refresh = vi.spyOn(axios, 'post');
    answer(401);
    await expect(apiClient.get('/dossiers')).rejects.toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
    expect(window.location.href).toBe('/login');
  });

  it('but not on /auth/me, whose 401 at start only says «not signed in»', async () => {
    answer(401);
    await expect(apiClient.get('/auth/me')).rejects.toBeTruthy();
    expect(window.location.href).not.toBe('/login');
  });
});

describe('a 401 from /local/online (G-774)', () => {
  it('is the question where the page runs, never the end of a session: no reload, no sign-in page', async () => {
    vi.stubGlobal('location', { pathname: '/norme', search: '', hash: '', href: 'http://localhost/norme' });
    answer(401, 'Missing or invalid authorization header');
    await expect(apiClient.get('/local/online')).rejects.toMatchObject({ status: 401 });
    expect(window.location.href).toBe('http://localhost/norme');
  });
});
