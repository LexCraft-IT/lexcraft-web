/**
 * Centralized API client using axios with interceptors for authentication and error handling.
 */
import axios from 'axios';
import type { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { forgetSession } from './authService';
import { stashReturnTo } from '../utils/returnTo';
import { browserOwner, forgetUserData } from './sessionEnd';

// API base URL - uses relative path to leverage Vite proxy in development
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// Create axios instance with default config.
//
// NOTE: do NOT set a default `Content-Type` here. Axios 1.x already
// auto-detects per request (plain objects → application/json, FormData →
// multipart/form-data with the browser-generated boundary, URLSearchParams →
// x-www-form-urlencoded). A hardcoded default wins over `postForm()` and the
// FormData auto-detection on some builds, leaving the browser unable to send
// the body (surfaces as ERR_TIMED_OUT on uploads).
/**
 * The header that says a request comes from the web app (A.1). The server's CSRF guard requires it on every request
 * that changes something, and the sign-in sets the session cookie only when it is there. A form on another site cannot
 * set a header. Hand-made `fetch` calls add it too (`webClientHeaders`).
 */
export const WEB_CLIENT_HEADER = 'X-VisuaLex-Client';
export const webClientHeaders = (): Record<string, string> => ({ [WEB_CLIENT_HEADER]: 'web' });

// The session is a cookie (A.1): same-origin requests carry it by themselves, and the page never sees it.
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 seconds
  headers: webClientHeaders(),
});

/**
 * The requests whose 401 is not the end of a session: the sign-in and the sign-up (their 401 answers the credentials
 * and goes to the form as it is, LC14), `/auth/me` at start (a 401 there only says «not signed in»), and
 * `/local/online`, the question whether the page runs in the desktop app, which the web online answers 401 to a reader
 * with no account (the norms read without signing in, G-774): a question about the place, never about the session.
 */
const NOT_A_SESSION_END = [
  '/auth/login',
  '/auth/register',
  '/auth/me',
  // Asked by the sign-in page itself (G-874): a server without the route answers 401, and ending the session there would
  // reload the page for ever.
  '/auth/signup-status',
  // The self-service links' pages are public: no session to end there.
  '/auth/verify-email',
  '/auth/resend-verification',
  '/auth/forgot-password',
  '/auth/reset-password',
  // The question where the page runs: the web answers it 401 to a reader with no account (G-774).
  '/local/online',
];

/**
 * The session is over (a 401): everything of the person goes, and the sign-in page opens, which brings the reader
 * back here.
 */
export function handleUnauthenticated(): void {
  // Whose page this is, read before the mark goes: only they are brought back to it (G-678 §6 #15).
  const owner = browserOwner();
  forgetUserData();
  forgetSession();
  stashReturnTo(`${window.location.pathname}${window.location.search}${window.location.hash}`, owner);
  window.location.href = '/login';
}

/** Whether an answer refuses the session: 401 or 403. A 429, a 5xx or no answer (undefined) does not. */
export function isRefusalStatus(status: unknown): boolean {
  return status === 401 || status === 403;
}

/**
 * Whether an answer is the desktop app's «online section» (its local server, G-612 §6): a part of LexCraft that lives
 * online only, the community's glosse say. It is not an error to show: the app does so by design.
 */
export function isOnlineSection(error: unknown): boolean {
  const failure = error as { status?: unknown; data?: { code?: unknown } } | null;
  return failure?.status === 503 && failure.data?.code === 'online_section';
}

/** What the desktop app says, quietly, where an online section would be. */
export const ONLINE_SECTION_NOTE = 'Le glosse della comunità si leggono sul web di LexCraft.';

/**
 * What the desktop app says, quietly, in place of each of the other online-only sections (G-677): one sentence per
 * section, no link (the local server never tells the page the online address, contract §7.3, and an outside link would
 * open inside the app's window). The glosse's own sentence is `ONLINE_SECTION_NOTE`.
 */
export const ONLINE_SECTION_NOTES = {
  forum: 'I dossier pubblici si leggono sul web di LexCraft.',
  community: 'La Community si legge sul web di LexCraft.',
  moderation: 'La moderazione del Forum si fa sul web di LexCraft.',
  /** Under a discussion the app reads: replying, voting and reporting are online-only. */
  communityWrite: 'Rispondere, votare e segnalare si fa sul web di LexCraft.',
  learn: 'Learn si usa sul web di LexCraft.',
  connectApp: 'Collegare un’app AI si fa sul web di LexCraft.',
  merlt: 'I dati di MERL-T si gestiscono sul web di LexCraft.',
} as const;

/** The norms read without signing in (G-774): the limit reached, and the invitation to sign in. */
export const ANONYMOUS_LIMIT_WORDS = {
  reached: 'Hai letto molte norme senza accedere: senza un account se ne leggono fino a 60 ogni 10 minuti e 300 al giorno. Accedi per continuare.',
  invite: 'Con un account leggi senza questo limite, e hai le sentenze, le note e i dossier di studio.',
} as const;

/** Whether an answer is the limit of the norms read without signing in (429 `anonymous_limit`). */
export function isAnonymousLimit(status: number, body: unknown): boolean {
  return status === 429 && (body as { code?: unknown } | null)?.code === 'anonymous_limit';
}

/** The plain words a reader gets when the server could not be reached. */
export const CONNECTION_FAILED_MESSAGE = 'Connessione al server non riuscita. La sessione resta aperta: riprova tra poco.';

/** A server's limit of requests (429). No time promised: the sign-in's limit blocks for 15 minutes, others for one. */
export const TOO_MANY_REQUESTS_MESSAGE = 'Troppe richieste in poco tempo. Riprova più tardi.';

/** The 429's words, with the wait the server gives in `Retry-After` (seconds) when it gives one. */
function tooManyRequestsMessage(retryAfter: unknown): string {
  const seconds = Number(retryAfter);
  if (!retryAfter || !Number.isFinite(seconds) || seconds <= 0) return TOO_MANY_REQUESTS_MESSAGE;
  const minutes = Math.ceil(seconds / 60);
  return `Troppe richieste in poco tempo. Riprova tra ${minutes === 1 ? 'un minuto' : `${minutes} minuti`}.`;
}

/** No answer at all (network, timeout). */
export const NO_ANSWER_MESSAGE = 'Il server non risponde. Controlla la connessione e riprova.';

/**
 * The server's rule for a password at sign-up (apps/server, `registerSchema`: at least 8 characters, one lowercase,
 * one uppercase, one digit), the same regex, and the words that say it under the field and when it is broken.
 */
export const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
export const PASSWORD_RULE_HINT = 'Almeno 8 caratteri, con una maiuscola, una minuscola e un numero.';
export const PASSWORD_RULE_ERROR = 'La password deve avere almeno 8 caratteri, con una maiuscola, una minuscola e un numero.';
const SERVER_PASSWORD_RULE = 'Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number';

/** The server's English answers a reader can meet, in Italian; any other passes as the server wrote it. */
const SERVER_WORDS: Record<string, string> = {
  // A weak password, as the server's validation groups it by field (alone, or after the length check).
  [`Invalid request: password (${SERVER_PASSWORD_RULE})`]: PASSWORD_RULE_ERROR,
  [`Invalid request: password (Too small: expected string to have >=8 characters; ${SERVER_PASSWORD_RULE})`]: PASSWORD_RULE_ERROR,
  'Invalid credentials': 'Email o password non corrette.',
  'User with this email or username already exists': 'Esiste già un account con questa email o questo nome utente.',
  'Internal server error': 'Errore del server. Riprova tra poco.',
  'Not found': 'Non trovato.',
  'Authentication required': 'Accedi per continuare.',
  'Missing or invalid authorization header': 'Accedi per continuare.',
  'Invalid or expired token': 'Accedi per continuare.',
  'Admin access required': 'Serve un account di amministrazione.',
};

/**
 * A 401 ends the session (A.1: no refresh; the server's session is over): everything of the person goes and the
 * sign-in page opens. A 403 `csrf_refused` is an error to show, never a sign-out; a 5xx or no answer keeps the reader
 * signed in (T80).
 */
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig | undefined;
    if (error.response?.status === 401 && !NOT_A_SESSION_END.includes(originalRequest?.url ?? '')) {
      handleUnauthenticated();
    }

    // For other errors, reject with formatted error
    const responseData = error.response?.data as { detail?: string } | undefined;
    const status = error.response?.status;
    return Promise.reject({
      status,
      // The server's limit answers in English, and axios's own words («Request failed with status code 500»,
      // «Network Error») are English too: the reader gets Italian, and what to do.
      message: status === 429 && (responseData as { error?: unknown } | undefined)?.error !== 'signup_daily_limit'
        ? tooManyRequestsMessage(error.response?.headers?.['retry-after'])
        : (responseData?.detail && (SERVER_WORDS[responseData.detail] ?? responseData.detail)) || (status ? `Richiesta non riuscita (errore ${status}). Riprova tra poco.` : NO_ANSWER_MESSAGE),
      data: responseData,
      // The write limiter's wait, in seconds, for a caller that waits and tries again (an import).
      retryAfter: error.response?.headers?.['retry-after'],
    });
  }
);

/**
 * Generic GET request
 */
export const get = async <T = unknown>(url: string, params?: Record<string, unknown>): Promise<T> => {
  const response = await apiClient.get<T>(url, { params });
  return response.data;
};

/**
 * Generic POST request
 */
export const post = async <T = unknown>(url: string, data?: unknown): Promise<T> => {
  const response = await apiClient.post<T>(url, data);
  return response.data;
};

/**
 * Generic PUT request
 */
export const put = async <T = unknown>(url: string, data?: unknown): Promise<T> => {
  const response = await apiClient.put<T>(url, data);
  return response.data;
};

/**
 * Generic PATCH request
 */
export const patch = async <T = unknown>(url: string, data?: unknown): Promise<T> => {
  const response = await apiClient.patch<T>(url, data);
  return response.data;
};

/**
 * Generic DELETE request
 */
export const del = async <T = unknown>(url: string): Promise<T> => {
  const response = await apiClient.delete<T>(url);
  return response.data;
};

// Export as both named and default for flexibility
export { apiClient };
export default apiClient;
