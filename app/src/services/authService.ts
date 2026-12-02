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
} from '../types/api';

/**
 * Register a new user (returns pending approval status)
 */
export const register = async (data: UserRegisterRequest): Promise<RegisterResponse> => {
  return post<RegisterResponse>('/auth/register', data);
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
  } catch {
    // the session ends on the server at its next use, or at its expiry
  }
  window.location.href = '/login';
};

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
    currentUserRequest = get<UserResponse>('/auth/me').then(
      (user) => {
        signedIn = true;
        return user;
      },
      (error: unknown) => {
        currentUserRequest = null;
        // Only a refusal says «not signed in»; a 429, a 5xx or no answer leave the question open.
        const status = (error as { status?: unknown } | null)?.status;
        if (status === 401 || status === 403) signedIn = false;
        throw error;
      },
    );
  }
  return currentUserRequest;
};

/**
 * Change user password
 */
export const changePassword = async (data: ChangePasswordRequest): Promise<UserResponse> => {
  const user = await put<UserResponse>('/auth/change-password', data);
  currentUserRequest = Promise.resolve(user);
  return user;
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
