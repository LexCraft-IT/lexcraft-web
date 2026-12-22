import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api', () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}));

import { get, post, put } from '../api';
import { memoryStorage } from '../../test/memoryStorage';

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
});
import { LOGOUT_PENDING_KEY, changePassword, forgetSession, getCurrentUser, isAuthenticated, isSessionKnown, login } from '../authService';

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

    // The server answers a message, not the user: the user stays the one known.
    vi.mocked(put).mockResolvedValueOnce({ message: 'Password changed successfully' });
    await expect(changePassword({ current_password: 'x', new_password: 'y' })).resolves.toEqual(alice);
    await expect(getCurrentUser()).resolves.toEqual(alice);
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

  it('the tokens of before go once at load', async () => {
    localStorage.setItem('access_token', 'old-a');
    localStorage.setItem('refresh_token', 'old-r');
    vi.resetModules();
    await import('../authService');
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
  });

  it('an older /auth/me answer does not undo a sign-in made meanwhile', async () => {
    let refuse: (error: unknown) => void = () => {};
    vi.mocked(get).mockReturnValueOnce(new Promise((_, reject) => { refuse = reject; }));
    const asking = getCurrentUser().catch(() => undefined);
    vi.mocked(post).mockResolvedValueOnce({ user: alice });
    await login({ email: 'a@test.local', password: 'x' });
    refuse({ status: 401 });
    await asking;
    expect([isSessionKnown(), isAuthenticated()]).toEqual([true, true]);
    await expect(getCurrentUser()).resolves.toEqual(alice);
  });
});

describe('a sign-out the server did not confirm', () => {
  beforeEach(reset);

  it('is sent again before /auth/me at the next load, and then forgotten', async () => {
    localStorage.setItem(LOGOUT_PENDING_KEY, '1');
    const order: string[] = [];
    vi.mocked(post).mockImplementation(async (url: string) => { order.push(`post ${url}`); return undefined; });
    vi.mocked(get).mockImplementation(async (url: string) => { order.push(`get ${url}`); throw { status: 401 }; });
    await expect(getCurrentUser()).rejects.toEqual({ status: 401 });
    expect(order).toEqual(['post /auth/logout', 'get /auth/me']);
    expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBeNull();
  });

  // T201: the desktop app's local server has no sign-out (403 `local_mode`). Kept pending, the sign-out was sent again
  // at every load, refused every time, and the refusal read as «signed out»: the local profile closed for good.
  it('is forgotten when the server has no sign-out (the desktop app), and the session is asked for as usual', async () => {
    localStorage.setItem(LOGOUT_PENDING_KEY, '1');
    vi.mocked(post).mockRejectedValue({ status: 403, data: { code: 'local_mode' } });
    vi.mocked(get).mockResolvedValue(alice);
    await expect(getCurrentUser()).resolves.toEqual(alice);
    expect(isAuthenticated()).toBe(true);
    expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBeNull();
  });

  it('stays pending while the server still cannot be reached', async () => {
    localStorage.setItem(LOGOUT_PENDING_KEY, '1');
    vi.mocked(post).mockRejectedValue(new Error('offline'));
    await expect(getCurrentUser()).rejects.toThrow('offline');
    expect(localStorage.getItem(LOGOUT_PENDING_KEY)).toBe('1');
    expect(get).not.toHaveBeenCalled();
    localStorage.removeItem(LOGOUT_PENDING_KEY);
  });
});
