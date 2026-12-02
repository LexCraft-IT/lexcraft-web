import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api', () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}));

import { get, post, put } from '../api';
import { changePassword, forgetSession, getCurrentUser, isAuthenticated, isSessionKnown, login } from '../authService';

const alice = { id: 'u1', username: 'alice', email: 'a@test.local', is_admin: false };

// The module keeps the shared request and the state between tests; forgetting the session resets both.
async function reset() {
  forgetSession();
  vi.mocked(get).mockReset();
  vi.mocked(post).mockReset();
}

describe('getCurrentUser', () => {
  beforeEach(reset);

  it('asks /auth/me once however many components ask at the same time', async () => {
    vi.mocked(get).mockResolvedValue(alice);
    const users = await Promise.all([getCurrentUser(), getCurrentUser(), getCurrentUser()]);
    expect(users).toEqual([alice, alice, alice]);
    await getCurrentUser();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('does not keep a failure: the next caller asks again', async () => {
    vi.mocked(get).mockRejectedValueOnce(new Error('503')).mockResolvedValueOnce(alice);
    await expect(getCurrentUser()).rejects.toThrow('503');
    await expect(getCurrentUser()).resolves.toEqual(alice);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('takes the user the sign-in answers (A.1), and the user a password change returns, without asking again', async () => {
    vi.mocked(post).mockResolvedValueOnce({ user: alice });
    await login({ email: 'a@test.local', password: 'x' });
    await expect(getCurrentUser()).resolves.toEqual(alice);
    expect(get).not.toHaveBeenCalled();
    expect(isAuthenticated()).toBe(true);

    const renamed = { ...alice, username: 'alice2' };
    vi.mocked(put).mockResolvedValueOnce(renamed);
    await changePassword({ current_password: 'x', new_password: 'y' });
    await expect(getCurrentUser()).resolves.toEqual(renamed);
    expect(get).not.toHaveBeenCalled();
  });
});

describe('«am I signed in?», in memory (A.1)', () => {
  beforeEach(reset);

  it('is signed in once /auth/me answers the user', async () => {
    vi.mocked(get).mockResolvedValue(alice);
    await getCurrentUser();
    expect([isSessionKnown(), isAuthenticated()]).toEqual([true, true]);
  });

  it.each([401, 403])('is signed out once /auth/me refuses (%s)', async (status) => {
    vi.mocked(get).mockRejectedValue({ status });
    await expect(getCurrentUser()).rejects.toEqual({ status });
    expect([isSessionKnown(), isAuthenticated()]).toEqual([true, false]);
  });

  it.each([429, 503, undefined])('leaves the question open when /auth/me does not answer it (%s)', async (status) => {
    // A page just loaded: the module's state is fresh, unknown.
    vi.resetModules();
    const fresh = await import('../authService');
    const api = await import('../api');
    vi.mocked(api.get).mockRejectedValue({ status });
    await expect(fresh.getCurrentUser()).rejects.toEqual({ status });
    expect(fresh.isSessionKnown()).toBe(false);
  });

  it('stores nothing in the browser, and the tokens of before go once at load', () => {
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
  });
});
