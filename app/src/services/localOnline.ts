/**
 * The desktop app's link to LexCraft online (G-659, contract §7.3). In the app the page talks to a local server, which
 * forwards the public sources to the online server with the lawyer's account; these two routes are that server's own:
 * whether it holds a usable sign-in, and a request to start one. They exist only in the app. On the web online they
 * answer 404, and then everything here says «absent» and the page changes nothing.
 */
import { apiClient } from './api';

/** What the local server says about the sign-in it holds; never the token, the scopes or the address. */
export interface OnlineState {
  /** An online origin is configured in this build. */
  available: boolean;
  /** The held token is usable. */
  signedIn: boolean;
  /** Signed in, and the token may read the community's glosse. */
  glosse: boolean;
}

/** The sentence that tells the lawyer what leaves the computer, said before each sign-in. */
export const ONLINE_PRIVACY_SENTENCE = 'Le parole che cerchi escono dal computer verso LexCraft, come sul web; i dati delle pratiche non escono mai.';

/** The `fonte` a decision service answers (`fonte_non_raggiungibile`) when the local server asks for a sign-in. */
export const ONLINE_SIGN_IN_FONTE = 'accesso';

/** The code the local server gives a source request it could not forward for want of a sign-in. */
export const ONLINE_SIGN_IN_CODE = 'online_sign_in';

/**
 * The local server's state, or `null` where it has none (the route is absent: the web online, 404). Any other failure
 * is thrown: the caller decides whether it matters.
 */
export async function getOnlineState(): Promise<OnlineState | null> {
  try {
    const response = await apiClient.get('/local/online');
    const body = response.data as Partial<OnlineState> | null;
    if (!body || typeof body.available !== 'boolean') return null;
    return { available: body.available, signedIn: body.signedIn === true, glosse: body.glosse === true };
  } catch (error) {
    if ((error as { status?: unknown } | null)?.status === 404) return null;
    throw error;
  }
}

/**
 * Asks the desktop app to open a page of LexCraft online in the system browser (core: `POST /api/local/online/open`,
 * spec 2026-12-13-search-two-views §3.3): the path of the same page, which the app joins to its own online origin.
 * The path goes as the browser writes it (percent-encoded); anything outside printable ASCII is encoded once more.
 */
export async function openOnWeb(path: string): Promise<void> {
  // Every character outside printable ASCII, a whole code point at a time, and the backslash the local server refuses.
  const ascii = path.replace(/[^\x21-\x5b\x5d-\x7e]/gu, (character) => encodeURIComponent(character));
  await apiClient.post('/local/online/open', { path: ascii });
}

/** Asks the app to open the sign-in in the browser (202). A 409 `online_unavailable` is thrown as the axios layer shapes it. */
export async function requestOnlineSignIn(): Promise<void> {
  await apiClient.post('/local/online/sign-in');
}

/** Whether a failure of `requestOnlineSignIn` says this build has no online origin (409 `online_unavailable`). */
export function isOnlineUnavailable(error: unknown): boolean {
  const failure = error as { status?: unknown; data?: { code?: unknown } } | null;
  return failure?.status === 409 && failure.data?.code === 'online_unavailable';
}

/**
 * Whether a source route's answer is the local server asking for a sign-in: 503 `online_sign_in`. The answer is read
 * from a copy, so the caller can still read the original.
 */
export async function isOnlineSignInResponse(response: Response): Promise<boolean> {
  if (response.status !== 503) return false;
  try {
    const body: unknown = await response.clone().json();
    return typeof body === 'object' && body !== null && (body as { code?: unknown }).code === ONLINE_SIGN_IN_CODE;
  } catch {
    return false;
  }
}
