import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api', () => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));

import { memoryStorage } from '../../test/memoryStorage';
import { post } from '../api';
import { LOGOUT_PENDING_KEY, isAuthenticated, logout } from '../authService';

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
});
