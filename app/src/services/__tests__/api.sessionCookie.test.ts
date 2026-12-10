/**
 * The axios client and the session cookie (A.1, «For the web owner» 2 and 4): every request carries the web's header
 * and no token; a 401 ends the session; a refused write (403 csrf_refused), a 5xx or no answer does not.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';

vi.mock('../../components/ui/notifications/notifications', () => ({ notify: vi.fn() }));

import { memoryStorage } from '../../test/memoryStorage';
import { apiClient } from '../api';
import { onSessionEnd } from '../sessionEnd';

const realLocation = window.location;
let sent: InternalAxiosRequestConfig[];
let reset: ReturnType<typeof vi.fn<() => void>>;
let off: () => void;

function answer(status: number | null, data: unknown = {}) {
  apiClient.defaults.adapter = (config) => {
    sent.push(config);
    if (status === null) return Promise.reject(new AxiosError('offline', 'ERR_NETWORK', config));
    const response = { status, data, statusText: '', headers: {}, config };
    return status < 400 ? Promise.resolve(response) : Promise.reject(new AxiosError('failed', undefined, config, null, response));
  };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.stubGlobal('location', { pathname: '/pratiche', search: '', hash: '', href: 'http://localhost/pratiche' });
  sent = [];
  reset = vi.fn<() => void>();
  off = onSessionEnd(reset);
});

afterEach(() => {
  off();
  vi.stubGlobal('location', realLocation);
  vi.unstubAllGlobals();
});

describe('every request', () => {
  it.each(['get', 'post', 'put', 'delete'] as const)('carries the web header and no Authorization (%s)', async (method) => {
    answer(200);
    await apiClient[method]('/dossiers');
    expect(sent[0].headers['X-VisuaLex-Client']).toBe('web');
    expect(sent[0].headers.Authorization).toBeUndefined();
  });
});

describe('a 401', () => {
  it('ends the session: the person’s data go and the sign-in page opens, with the address kept', async () => {
    answer(401);
    await expect(apiClient.get('/dossiers')).rejects.toMatchObject({ status: 401 });
    expect(reset).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe('/login');
    // The address is kept with whose session ended and when (G-678 §6 #15).
    expect(JSON.parse(sessionStorage.getItem('vlx:return-to')!)).toMatchObject({ path: '/pratiche' });
  });

  it.each(['/auth/me', '/auth/login', '/auth/register'])('on %s does not: it answers the question or the form', async (url) => {
    answer(401);
    await expect(apiClient.post(url)).rejects.toMatchObject({ status: 401 });
    expect(reset).not.toHaveBeenCalled();
    expect(window.location.href).toBe('http://localhost/pratiche');
  });
});

describe('what keeps the session', () => {
  it('a write the server refuses as cross-site (403 csrf_refused): an error with the server’s words, no sign-out', async () => {
    answer(403, { detail: "Richiesta rifiutata: non risulta inviata dall'app.", code: 'csrf_refused' });
    await expect(apiClient.post('/dossiers', {})).rejects.toMatchObject({ status: 403, message: "Richiesta rifiutata: non risulta inviata dall'app." });
    expect(reset).not.toHaveBeenCalled();
    expect(window.location.href).toBe('http://localhost/pratiche');
  });

  it.each([500, 503, null])('a server error or no answer (%s)', async (status) => {
    answer(status);
    await expect(apiClient.get('/dossiers')).rejects.toBeTruthy();
    expect(reset).not.toHaveBeenCalled();
  });
});
