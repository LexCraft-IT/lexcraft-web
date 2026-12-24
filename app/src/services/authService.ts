/**
 * Authentication: sign-up, sign-in and sign-out, the current user. The session is a cookie the server sets (A.1).
 */
import { post, get, put } from './api';
import { forgetReturnTo } from '../utils/returnTo';
import { publishUser } from './authEvents';
import type {
  UserRegisterRequest,
  UserLoginRequest,
  LoginResponse,
  UserResponse,
  ChangePasswordRequest,
  RegisterResponse,
  VerifyEmailResponse,
} from '../types/api';

/**
 * Sign up (spec 2026-12-13-auth-self-service-design): the server mails a confirmation link. Its answer is the same
 * whether or not the address already has an account; a username already in use is a 400 `username_taken`.
 */
export const register = async (data: UserRegisterRequest): Promise<RegisterResponse> => {
  return post<RegisterResponse>('/auth/register', data);
};

/** Whether the server takes sign-ups now (G-874), and whether few seats are left. Never why, never how many. */
export const getSignupStatus = async (): Promise<{ open: boolean; few?: boolean }> => get<{ open: boolean; few?: boolean }>('/auth/signup-status');

/** Another confirmation link, to an address not confirmed yet. The same answer for any address. */
export const resendVerification = async (email: string): Promise<RegisterResponse> => {
  return post<RegisterResponse>('/auth/resend-verification', { email });
};

/** A link to choose a new password. The same answer for any address. */
export const forgotPassword = async (email: string): Promise<RegisterResponse> => {
  return post<RegisterResponse>('/auth/forgot-password', { email });
};

/** The new password, from the reset link's token. Every session of the account ends; none is opened. */
export const resetPassword = async (token: string, newPassword: string): Promise<{ message: string }> => {
  return post<{ message: string }>('/auth/reset-password', { token, new_password: newPassword });
};

/**
 * The click on the confirmation link, with the password chosen at sign-up (the server checks it: whoever registered
 * the address first with a password of their own must not share the account). Unless the account waits for an
 * administrator, the server opens a session (its cookie) and answers with the user, as a sign-in does.
 */
export const verifyEmail = async (token: string, password: string): Promise<VerifyEmailResponse> => {
  const response = await post<VerifyEmailResponse>('/auth/verify-email', { token, password });
  if (response.user) {
    signedIn = true;
    currentUserRequest = Promise.resolve(response.user);
  }
  return response;
};

/**
 * Sign in (A.1): the server opens a session and sets its cookie, which scripts cannot read; the answer is the user,
 * with no token. The `X-VisuaLex-Client: web` header every request of `apiClient` carries is what asks for the cookie.
 */
export const login = async (credentials: UserLoginRequest): Promise<LoginResponse> => {
  const response = await post<LoginResponse>('/auth/login', credentials);
  signedIn = true;
  currentUserRequest = Promise.resolve(response.user);
  return response;
};

/** The session is gone (refused, or signed out): only the state in memory, no redirect, nothing else. */
export const forgetSession = (): void => {
  signedIn = false;
  currentUserRequest = null;
};

/**
 * Sign out: the server ends this session and clears its cookie (`POST /auth/logout`), then the sign-in page. A server
 * that cannot be reached does not keep the reader in: the page goes to the sign-in all the same.
 */
export const logout = async (): Promise<void> => {
  forgetSession();
  forgetReturnTo();
  try {
    await post('/auth/logout');
  } catch (error) {
    // The desktop app's local server has no sign-out: nothing to send again (T201).
    if (isLocalModeRefusal(error)) {
      window.location.href = '/login';
      return;
    }
    // Not confirmed by the server: its cookie would still open the session for the next person at this computer. The
    // sign-out is sent again before anything else at the next load (`settlePendingLogout`).
    try {
      localStorage.setItem(LOGOUT_PENDING_KEY, '1');
    } catch {
      // storage refused: nothing more can be kept
    }
  }
  window.location.href = '/login';
};

/**
 * «Esci da tutti i dispositivi»: the server ends every web session of the account, this one included, and clears the
 * cookie. Unlike `logout`, a failure is thrown and nothing changes here: the other devices would still be signed in, and
 * the reader must know. `leaveAfterLogoutAll` follows, once what this browser holds of the person has been set aside.
 */
export const logoutAll = async (): Promise<void> => {
  await post('/auth/logout-all');
};

/** The way out after `logoutAll`: no session in memory, no page to come back to, the sign-in page. */
export const leaveAfterLogoutAll = (): void => {
  forgetSession();
  forgetReturnTo();
  window.location.href = '/login';
};

/** A sign-out the server did not confirm, to send again before `/auth/me` (`logout`). */
export const LOGOUT_PENDING_KEY = 'lexcraft.logout-pending';

/**
 * Whether a failure is the desktop app's local server saying it has no sign-in or sign-out (403 `local_mode`, G-514):
 * the local profile opens without a password and never closes.
 */
export function isLocalModeRefusal(error: unknown): boolean {
  const failure = error as { status?: unknown; data?: { code?: unknown } } | null;
  return failure?.status === 403 && failure.data?.code === 'local_mode';
}

/**
 * «Entra nel profilo locale» (the desktop app, T201): a sign-out kept to send again is forgotten (the local server has
 * none, so it was refused at every load and the profile stayed closed), and the page loads again on the search, where
 * `/auth/me` answers with the local profile. The window's cookie is the shell's, for the whole launch: nothing to sign in.
 */
export const enterLocalProfile = (): void => {
  try {
    localStorage.removeItem(LOGOUT_PENDING_KEY);
  } catch {
    // storage refused: nothing was kept either
  }
  signedIn = null;
  currentUserRequest = null;
  window.location.href = '/';
};

async function settlePendingLogout(): Promise<void> {
  let pending = false;
  try {
    pending = localStorage.getItem(LOGOUT_PENDING_KEY) !== null;
  } catch {
    return;
  }
  if (!pending) return;
  try {
    await post('/auth/logout');
  } catch (error) {
    // The desktop app's local server has no sign-out (T201): the sign-out kept is forgotten, and the profile opens.
    if (!isLocalModeRefusal(error)) throw error;
  }
  localStorage.removeItem(LOGOUT_PENDING_KEY);
}

// One GET /auth/me per page load, shared: every useAuth() caller (Layout, Sidebar,
// each MERL-T slot of each article…) asked on mount, some sixteen times for one
// article. Replaced on login, logout and password change; a failure is not kept.
let currentUserRequest: Promise<UserResponse> | null = null;

/**
 * «Am I signed in?», in memory (A.1, «For the web owner» 3): unknown (null) until `/auth/me` answers, then true or
 * false; set by sign-in and sign-out too. The session itself is a cookie the page cannot read.
 */
let signedIn: boolean | null = null;

/**
 * Get current authenticated user info
 */
export const getCurrentUser = (): Promise<UserResponse> => {
  if (!currentUserRequest) {
    // An answer counts only while this request is still the current one: a sign-in or sign-out made meanwhile replaced
    // it, and an older 401 (or 200) must not undo what the reader did since.
    const request: Promise<UserResponse> = settlePendingLogout()
      .then(() => get<UserResponse>('/auth/me'))
      .then(
        (user) => {
          if (currentUserRequest === request) signedIn = true;
          return user;
        },
        (error: unknown) => {
          if (currentUserRequest === request) {
            currentUserRequest = null;
            // Only a refusal says «not signed in»; a 429, a 5xx or no answer leave the question open.
            const status = (error as { status?: unknown } | null)?.status;
            if (status === 401 || status === 403) signedIn = false;
          }
          throw error;
        },
      );
    currentUserRequest = request;
  }
  return currentUserRequest;
};

/**
 * Change user password
 */
export const changePassword = async (data: ChangePasswordRequest): Promise<UserResponse> => {
  // The server answers `{ message }`, not the user: the user stays the one already known (or is asked again).
  await put('/auth/change-password', data);
  return getCurrentUser();
};

/**
 * Turn the development mode on or off for the signed-in account. The server refuses (403) when the
 * administrator has not enabled the account. The answer is the user as `/auth/me` gives it: it
 * becomes the shared current user and is published, so every mounted `useAuth()` follows at once.
 */
export const setDevMode = async (enabled: boolean): Promise<UserResponse> => {
  const user = await put<UserResponse>('/auth/dev-mode', { enabled });
  currentUserRequest = Promise.resolve(user);
  publishUser(user);
  return user;
};

/** Whether the reader is signed in, as far as this page knows (see `signedIn`). */
export const isAuthenticated = (): boolean => signedIn === true;

/** Whether `/auth/me` (or a sign-in or sign-out) has answered the question yet. */
export const isSessionKnown = (): boolean => signedIn !== null;

// The tokens of before the session cookie (A.1) go once, at the first load after the release.
try {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
} catch {
  // storage unavailable: nothing to remove
}
