/** POST /fetch_measure and POST /search_measures through legalFetch (design 2026-12-12 §5). */
import { legalFetch } from './legalFetch';
import { ONLINE_SIGN_IN_FONTE, isOnlineSignInResponse } from './localOnline';
import type {
  FetchMeasureAnswer, MeasureReference, MeasureSearchQuery, SearchMeasuresAnswer,
} from '../types/measures';

/** The six answers `/fetch_measure` writes: a new one fails to compile here. */
const FETCH_ESITI: Record<FetchMeasureAnswer['esito'], true> = {
  trovata: true,
  ambigua: true,
  non_trovata: true,
  fonte_non_raggiungibile: true,
  richiesta_non_valida: true,
  errore_interno: true,
};

/** The four answers `/search_measures` writes. */
const SEARCH_ESITI: Record<SearchMeasuresAnswer['esito'], true> = {
  risultati: true,
  fonte_non_raggiungibile: true,
  richiesta_non_valida: true,
  errore_interno: true,
};

function isAnswer<T extends { esito: string }>(body: unknown, esiti: Record<T['esito'], true>): body is T {
  if (typeof body !== 'object' || body === null) return false;
  const esito = (body as { esito?: unknown }).esito;
  return typeof esito === 'string' && Object.hasOwn(esiti, esito);
}

/** Tells the server that a copy kept in reserve is shown here as a copy (`measureCopyMessage`): without it, none is given. */
const SHOWS_COPIES = { 'X-Reserve-Copy': '1' };

type Unreachable = { esito: 'fonte_non_raggiungibile'; fonte: string };

/**
 * Posts a body and reads the route's own answer, whatever the status. A body without one of the route's `esito`
 * values (the rate limit's `{"error": …}`, the login gate's answer, a page of the framework or of the ingress) is not
 * its answer: a source that does not answer, never «not found». Rejects when no response arrives at all, on a network
 * failure or an abort.
 */
async function post<T extends { esito: string }>(path: string, body: unknown, esiti: Record<T['esito'], true>, headers?: Record<string, string>): Promise<T | Unreachable> {
  const response = await legalFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  // The desktop app, not yet signed in to LexCraft online (G-659): told apart, for the panel that signs in.
  if (await isOnlineSignInResponse(response)) return { esito: 'fonte_non_raggiungibile', fonte: ONLINE_SIGN_IN_FONTE };
  // the quota of the login gate or the per-IP rate limit: no `esito`, and never «not found»
  if (response.status === 429) return { esito: 'fonte_non_raggiungibile', fonte: 'quota' };
  let answer: unknown = null;
  try {
    answer = await response.json();
  } catch (error) {
    console.error(`${path.slice(1)}: the answer is not JSON`, { status: response.status, error });
  }
  if (isAnswer<T>(answer, esiti)) return answer;
  return { esito: 'fonte_non_raggiungibile', fonte: `risposta ${response.status}` };
}

/**
 * The route's answer to a reference: a numbered measure (the day or the year narrow it), or a document by its web
 * document number (Garante) or its page of the Bollettino (CONSOB). One of the six answers as it comes, or a
 * `fonte_non_raggiungibile` for a response that is not the route's.
 */
export function fetchMeasure(reference: MeasureReference): Promise<FetchMeasureAnswer> {
  return post<FetchMeasureAnswer>('/fetch_measure', reference, FETCH_ESITI, SHOWS_COPIES);
}

/**
 * One page (1 to 10) of an authority's own list, newest first. The words travel in the body, never in an address. Empty
 * fields are not sent: the route refuses an unknown or empty one.
 */
export function searchMeasures(query: MeasureSearchQuery): Promise<SearchMeasuresAnswer> {
  const body = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== ''));
  return post<SearchMeasuresAnswer>('/search_measures', body, SEARCH_ESITI);
}
