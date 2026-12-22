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
  /** This app offers publishing in the community (G-850); absent from an older one. */
  publishOffered?: boolean;
  /** It may publish now: the permission is there. */
  publish?: boolean;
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
    return { available: body.available, signedIn: body.signedIn === true, glosse: body.glosse === true, publishOffered: body.publishOffered === true, publish: body.publish === true };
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

/** The lawyer's choices about the sources and the glosse (core: `GET /api/local/choices`, T201). */
export interface LocalChoices {
  sources: 'unset' | 'local' | 'online';
  glosse: 'unset' | 'on' | 'off';
}

/** The choices, or `null` where the local server does not say them (the web online, an app whose core is older). */
export async function getLocalChoices(): Promise<LocalChoices | null> {
  try {
    const response = await apiClient.get('/local/choices');
    const body = response.data as Partial<LocalChoices> | null;
    if (!body || typeof body.sources !== 'string' || typeof body.glosse !== 'string') return null;
    return { sources: body.sources, glosse: body.glosse };
  } catch {
    return null;
  }
}

/**
 * Whether the local server keeps the glosse away by the lawyer's choice: turned off, or not chosen yet while the sources
 * are read on the computer (core: `sources.ts`, the glosse' forwarder).
 */
export function glosseTurnedOff(choices: LocalChoices): boolean {
  return choices.glosse === 'off' || (choices.glosse === 'unset' && choices.sources === 'local');
}

/** Asks the app to open «Fonti e dati…», where the lawyer changes the choices (202). */
export async function openSourcesChoice(): Promise<void> {
  await apiClient.post('/local/sources/choose');
}

/** Asks the app to sign out of LexCraft online only: the local profile and its practices stay (202). */
export async function signOutOnline(): Promise<void> {
  await apiClient.post('/local/online/sign-out');
}

/** The lawyer's click for where the sources are read: as the app's own question does (202). */
export async function setSourcesMode(mode: 'local' | 'online'): Promise<void> {
  await apiClient.post('/local/sources/mode', { mode });
}

/** The size of the local sources' data in bytes, or `null` where the app does not say it. */
export async function getLocalSourcesSpace(): Promise<number | null> {
  try {
    const response = await apiClient.get('/local/sources/space');
    const bytes = (response.data as { bytes?: unknown } | null)?.bytes;
    return typeof bytes === 'number' ? bytes : null;
  } catch {
    return null;
  }
}

/** Asks the app to remove the local sources' data, while the sources are read online (202; 409 `sources_local`). */
export async function clearLocalSources(): Promise<void> {
  await apiClient.post('/local/sources/clear');
}

/** The sentence every way of connecting says: nothing of the practices goes online. */
export const PRACTICES_STAY_SENTENCE = 'Le tue pratiche restano su questo computer.';
