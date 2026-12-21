import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api', () => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));

import { memoryStorage } from '../../test/memoryStorage';
import { post } from '../api';
import { LOGOUT_PENDING_KEY, enterLocalProfile, isAuthenticated, isSessionKnown, leaveAfterLogoutAll, logout, logoutAll } from '../authService';

const realLocation = window.location;

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
  sessionStorage.clear();
  vi.stubGlobal('location', { pathname: '/pratiche', search: '', hash: '', href: 'http://localhost/dossier' });
});

afterEach(() => {
  vi.stubGlobal('location', realLocation);
  vi.unstubAllGlobals();
});

describe('logout', () => {
  it('ends the session on the server, forgets the address kept for the next login, and goes to the login', async () => {
    sessionStorage.setItem('vlx:return-to', '/sentenze/cassazione/99999/2024');
    vi.mocked(post).mockResolvedValueOnce(undefined);
    await logout();
    expect(post).toHaveBeenCalledWith('/auth/logout');
    expect(sessionStorage.getItem('vlx:return-to')).toBeNull();
    expect(isAuthenticated()).toBe(false);
    expect(window.location.href).toBe('/login');
  });

  it('goes to the login even when the server cannot be reached, and keeps the sign-out to send again', async () => {
    vi.mocked(post).mockRejectedValueOnce(new Error('offline'));
    await logout();
    expect(window.location.href).toBe('/login');
    expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBe('1');
  });

  it('keeps nothing to send again where the server has no sign-out (the desktop app, T201)', async () => {
    vi.mocked(post).mockRejectedValueOnce({ status: 403, data: { code: 'local_mode' } });
    await logout();
    expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBeNull();
  });
});

describe('enterLocalProfile (the desktop app, T201)', () => {
  it('forgets any sign-out kept, and the page is loaded again on the search, which asks for the local profile', () => {
    localStorage.setItem(LOGOUT_PENDING_KEY, '1');
    enterLocalProfile();
    expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBeNull();
    expect(isSessionKnown()).toBe(false);
    expect(window.location.href).toBe('/');
  });
});

describe('logoutAll', () => {
  it('asks the server, and only then is the page left for the login with no address kept', async () => {
    sessionStorage.setItem('vlx:return-to', '/sentenze/cassazione/99999/2024');
    vi.mocked(post).mockResolvedValueOnce(undefined);
    await logoutAll();
    expect(post).toHaveBeenLastCalledWith('/auth/logout-all');
    expect(window.location.href).not.toBe('/login');
    leaveAfterLogoutAll();
    expect(sessionStorage.getItem('vlx:return-to')).toBeNull();
    expect(isAuthenticated()).toBe(false);
    expect(window.location.href).toBe('/login');
  });

  it('throws when the server does not answer: the other devices are still signed in', async () => {
    vi.mocked(post).mockRejectedValueOnce(new Error('offline'));
    await expect(logoutAll()).rejects.toThrow('offline');
    expect(window.location.href).not.toBe('/login');
    expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBeNull();
  });
});
