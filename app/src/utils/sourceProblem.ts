/**
 * What went wrong with a request to the sources, worded for the reader (T172): what happened (`title`), why and what
 * to do (`reason`), and whether trying again may help (`retry`). One reading for every source surface — the search,
 * a citation's preview, a practice's «Articoli da una norma», the Massimario — so the same failure has the same words
 * everywhere, and `features/problems/ProblemNotice` draws it.
 *
 * The answer says why in its body. The Python API answers `{ error, code }` (`_error_response`: `bad_request`,
 * `not_found`, `article_not_in_act`, `rate_limited`, `index_unavailable`, `source_refused`, `internal_error`); the desktop app's local
 * server `{ detail, code }` (`online_sign_in`, `online_unavailable`, `network_needed`, `sources_starting`,
 * `online_section`, `bad_gateway`, `bad_request`), its `detail` already in Italian for the reader. A body with no code
 * (an older core, a proxy's empty 403 or 502, a framework's page) is read by its status alone, and a 5xx's or an
 * unknown body's own text is never shown: it may be an exception's English.
 */
import { labelFromParams } from './sources';
import { ANONYMOUS_LIMIT_WORDS } from '../services/api';
import { retryTime } from './officialSource';
import { isEuropeanAct } from './versionDisplay';

export type SourceProblemKind =
  /** The asked article is not in the act: a mistyped number («art. 20433 c.c.»). */
  | 'article_not_in_act'
  /** Something else asked is not there. */
  | 'not_found'
  /** The desktop app is not signed in to LexCraft online: `ConnectOnlinePanel` answers it. */
  | 'sign_in'
  /** The desktop app answered for itself (no online origin, no network, a section only online…): its words. */
  | 'app'
  /** The request itself is malformed. */
  | 'bad_request'
  /** Too many requests in a short time. */
  | 'rate_limited'
  /** The source, or the way to it, did not answer. */
  | 'source_down'
  /** No answer at all: the network. */
  | 'offline'
  /** Nothing failed: there is nothing there yet (an archive not loaded). */
  | 'empty';

export interface SourceProblem {
  kind: SourceProblemKind;
  /** What happened, short, as a heading: «art. 20433 c.c. non esiste». */
  title: string;
  /** Why, and what to do. */
  reason: string;
  /** Whether the same request may succeed if asked again («Riprova»). */
  retry: boolean;
  /** An article not in its act: the one a typo away, as the act writes it, when the core found one (C1). */
  nearestArticle?: string;
  /** The source's own site, for whoever needs the text now: only when it refuses us. */
  official?: { label: string; url: string };
}

/** What was asked, so the words can name it: an article as the search asks it. */
export interface AskedNorm {
  act_type?: string;
  act_number?: string;
  date?: string;
  article?: string;
  annex?: string;
}

const SOURCE_DOWN: SourceProblem = {
  kind: 'source_down',
  title: 'La fonte non risponde',
  reason: 'Il servizio che legge le fonti non ha risposto. Riprova tra poco.',
  retry: true,
};

const OFFLINE: SourceProblem = {
  kind: 'offline',
  title: 'Nessuna risposta',
  reason: 'La richiesta non è arrivata: controlla la connessione e riprova.',
  retry: true,
};

/** The headings of the desktop app's own answers; the reason is the app's `detail`. */
const APP_TITLES: Record<string, { title: string; retry: boolean }> = {
  online_unavailable: { title: 'Fonti non collegate', retry: false },
  network_needed: { title: 'Serve la rete', retry: true },
  sources_starting: { title: 'Le fonti si stanno avviando', retry: true },
  online_section: { title: 'Sezione online', retry: false },
  bad_gateway: { title: 'La fonte non risponde', retry: true },
};

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** «art. 20433 c.c.» from what was asked, or '' when it says too little to be named. */
export function askedLabel(asked: AskedNorm | undefined): string {
  if (!asked?.act_type?.trim() || !asked.article?.trim()) return '';
  try {
    return labelFromParams({
      act_type: asked.act_type, act_number: asked.act_number, date: asked.date, article: asked.article, annex: asked.annex,
    });
  } catch {
    return '';
  }
}

/**
 * The problem an answer's status and parsed body say. `asked`, when given, lets an article not in its act be named.
 * A body that is not an object (none, a page) counts as saying nothing.
 */
export function problemFromAnswer(status: number, body: unknown, asked?: AskedNorm): SourceProblem {
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const code = text(record.code);
  const detail = text(record.detail);
  const error = text(record.error);

  if (code === 'online_sign_in') {
    return {
      kind: 'sign_in',
      title: 'Collega il tuo account LexCraft',
      reason: detail || 'Per leggere le fonti, collega l’app al tuo account LexCraft online.',
      retry: false,
    };
  }
  // The source refuses the API, which leaves it alone until `retry_at` (24 December 2026): when to ask again, and where
  // to read meanwhile.
  if (code === 'source_refused') {
    const time = retryTime(record.retry_at);
    return {
      kind: 'source_down',
      title: 'La fonte rifiuta le nostre richieste',
      reason: time ? `Riprova dopo le ${time}, oppure leggi il testo sul sito ufficiale.` : 'Riprova tra qualche minuto, oppure leggi il testo sul sito ufficiale.',
      retry: true,
      official: isEuropeanAct(asked?.act_type)
        ? { label: 'Apri EUR-Lex', url: 'https://eur-lex.europa.eu/' }
        : { label: 'Apri Normattiva', url: 'https://www.normattiva.it/' },
    };
  }
  const app = APP_TITLES[code];
  if (app && detail) return { kind: 'app', title: app.title, reason: detail, retry: app.retry };

  if (code === 'article_not_in_act' || (status === 404 && /non presente/i.test(error) && !code)) {
    // C1 (rifinitura 2): the act named in full where it is a code («Il codice civile non ha un art. 20433»), the last
    // article and the nearest one when the core says them (`last_article`, `nearest_article`, contract 2.1.0).
    const label = askedLabel(asked);
    const act = asked?.act_type?.trim().toLowerCase() ?? '';
    const article = asked?.article?.trim() ?? '';
    const last = text(record.last_article);
    const nearest = text(record.nearest_article);
    const title = article && /^codice /.test(act) && !asked?.annex
      ? `Il ${act} non ha un art. ${article}`
      : article && act === 'costituzione' ? `La Costituzione non ha un art. ${article}`
      : label ? `${label} non esiste` : 'Articolo non trovato';
    return {
      kind: 'article_not_in_act',
      title,
      reason: last
        ? `L’ultimo articolo è il ${last}. Controlla il numero.`
        : 'L’atto non ha un articolo con questo numero: controlla il numero e cerca di nuovo.',
      retry: false,
      ...(nearest ? { nearestArticle: nearest } : {}),
    };
  }
  if (status === 404) {
    return { kind: 'not_found', title: 'Non trovato', reason: error || detail || 'La fonte non ha questo testo.', retry: false };
  }
  // An answer that came through but carries an error (a route that reads a source and failed inside a 200): its
  // text may be an exception's, so it is not shown.
  if (status < 400 && error) {
    return { kind: 'source_down', title: 'Testo non disponibile', reason: 'La fonte non ha restituito questo testo. Riprova tra poco.', retry: true };
  }
  if (status === 400 || status === 413 || code === 'bad_request') {
    return { kind: 'bad_request', title: 'Richiesta non valida', reason: error || detail || 'Controlla i dati della ricerca.', retry: false };
  }
  // The norms read without signing in (G-774): their own limit, with the way on.
  if (status === 429 && code === 'anonymous_limit') {
    return { kind: 'rate_limited', title: 'Limite di lettura senza accesso', reason: ANONYMOUS_LIMIT_WORDS.reached, retry: false };
  }
  if (status === 429) {
    return { kind: 'rate_limited', title: 'Troppe richieste', reason: 'Aspetta qualche secondo e riprova.', retry: true };
  }
  // The act's index could not be read now: the API says which articles and why, in Italian (an older core, no code).
  if (status === 503 && (code === 'index_unavailable' || !code) && error) {
    return { kind: 'source_down', title: 'L’indice dell’atto non si legge ora', reason: error, retry: true };
  }
  return SOURCE_DOWN;
}

/** The problem a failed `Response` says, read from a copy so the caller can still read the original. */
export async function problemFromResponse(response: Response, asked?: AskedNorm): Promise<SourceProblem> {
  let body: unknown = null;
  try {
    body = await response.clone().json();
  } catch {
    body = null;
  }
  return problemFromAnswer(response.status, body, asked);
}

/** A failure that carries its problem, for code that throws and a caller that draws. */
export class SourceProblemError extends Error {
  readonly problem: SourceProblem;
  constructor(problem: SourceProblem) {
    super(`${problem.title}. ${problem.reason}`);
    this.name = 'SourceProblemError';
    this.problem = problem;
  }
}

/**
 * The problem any failure says: a `SourceProblemError`'s own, an axios-shaped failure's (`status` and `data`, as
 * `apiClient` rejects), and otherwise a request that got no answer (`fetch`'s `TypeError`).
 */
export function problemFromError(error: unknown): SourceProblem {
  if (error instanceof SourceProblemError) return error.problem;
  const failure = error as { status?: unknown; data?: unknown } | null;
  if (failure && typeof failure.status === 'number' && failure.status > 0) return problemFromAnswer(failure.status, failure.data);
  if (error instanceof TypeError) return OFFLINE;
  return SOURCE_DOWN;
}
