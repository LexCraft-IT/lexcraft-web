/**
 * The Massimario's reviews, read from the Python API's own store (`POST /fetch_rassegne`, through
 * legalFetch: behind the login, ADR-001), and the reference of another article read by
 * `/parse_query`. Design `2026-10-30-rassegne-without-merlt` §3 (a), PR 2; the keyword search is
 * G-399; the search in every volume (`POST /search_rassegne`) is the page «Rassegne», G-404; the volumes read as
 * books (`POST /fetch_rassegne_volumi`, `_indice`, `_capitolo`) are its view «Volumi». No MERL-T hop: the reviews show
 * with MERL-T off.
 */
import { legalFetch } from './legalFetch';
import { problemFromError, problemFromResponse, type SourceProblem } from '../utils/sourceProblem';
import type {
  RassegnaCapitoloResponse, RassegnaIndiceResponse, RassegneQuery, RassegneResponse, RassegneSearchQuery,
  RassegneSearchResponse, RassegneVolumiResponse,
} from '../components/features/rassegne/types';

/** A load that did not answer the reviews: `status` is the HTTP status, undefined when no answer came. */
export class RassegneError extends Error {
  readonly status: number | undefined;
  /** Why, in `sourceProblem`'s words (T172): the desktop app not connected, the source down, no answer. */
  readonly problem: SourceProblem;
  constructor(status: number | undefined, problem?: SourceProblem) {
    super(status === undefined ? 'rassegne: no answer' : `rassegne: HTTP ${status}`);
    this.name = 'RassegneError';
    this.status = status;
    this.problem = problem ?? problemFromError(status === undefined ? new TypeError('no answer') : { status, data: null });
  }
}

/** One of the reviews' routes: a POST with a JSON body, so nothing asked sits in an address, where access logs keep it. */
async function post<T>(route: string, body: Record<string, string | number>): Promise<T> {
  let response: Response;
  try {
    response = await legalFetch(route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new RassegneError(undefined);
  }
  if (!response.ok) throw new RassegneError(response.status, await problemFromResponse(response));
  try {
    return (await response.json()) as T;
  } catch {
    throw new RassegneError(response.status);
  }
}

/**
 * A page of the paragraphs citing a norm. A POST, so a keyword search (`q`) never sits in an
 * address, where access logs keep it (the route refuses `q` in a query string).
 */
export function fetchRassegne(query: RassegneQuery): Promise<RassegneResponse> {
  const body: Record<string, string | number> = { urn: query.urn };
  if (query.anno !== undefined) body.anno = query.anno;
  if (query.archivio) body.archivio = query.archivio;
  if (query.cursor) body.cursor = query.cursor;
  if (query.q) body.q = query.q;
  return post<RassegneResponse>('/fetch_rassegne', body);
}

/**
 * A page of the passages of every volume holding the words of `query.q` (the page «Rassegne»). A POST
 * only, so the words never sit in an address.
 */
export function searchRassegne(query: RassegneSearchQuery): Promise<RassegneSearchResponse> {
  const body: Record<string, string | number> = { q: query.q };
  if (query.archivio) body.archivio = query.archivio;
  if (query.anno_dal !== undefined) body.anno_dal = query.anno_dal;
  if (query.anno_al !== undefined) body.anno_al = query.anno_al;
  if (query.ordine) body.ordine = query.ordine;
  if (query.cursor) body.cursor = query.cursor;
  return post<RassegneSearchResponse>('/search_rassegne', body);
}

/** The volumes the store holds, newest review first; none when no store is built on this installation. */
export function fetchRassegneVolumi(): Promise<RassegneVolumiResponse> {
  return post<RassegneVolumiResponse>('/fetch_rassegne_volumi', {});
}

/** A volume's index: its parts, chapters and sections. A 404 when the store does not hold the volume. */
export function fetchRassegnaIndice(volume: number): Promise<RassegnaIndiceResponse> {
  return post<RassegnaIndiceResponse>('/fetch_rassegne_indice', { volume });
}

/** The chapter that holds a section, whole (a section outside any chapter alone). A 404 when it is not in the store. */
export function fetchRassegnaCapitolo(volume: number, sezione: number): Promise<RassegnaCapitoloResponse> {
  return post<RassegnaCapitoloResponse>('/fetch_rassegne_capitolo', { volume, sezione });
}

export type ArticleReference =
  | { esito: 'articolo'; urn: string; label: string }
  /** read, but naming no article (an act alone) or more than one */
  | { esito: 'non_un_articolo' }
  | { esito: 'non_riconosciuto' }
  | { esito: 'non_disponibile' };

/** A list or a range of articles, as `/parse_query` tells them apart. */
const SEVERAL = /,|^\s*\d+\s*-\s*\d+\s*$/;

/** «art. 1218 c.c.» → the article's URN and its citation, through the parser the search field uses. */
export async function readArticleReference(text: string): Promise<ArticleReference> {
  let response: Response;
  try {
    response = await legalFetch('/parse_query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: text }),
    });
  } catch {
    return { esito: 'non_disponibile' };
  }
  if (!response.ok) return { esito: 'non_disponibile' };
  let data: { recognized?: boolean; urn?: string | null; display?: string | null; parsed?: { article?: unknown } | null };
  try {
    data = await response.json();
  } catch {
    return { esito: 'non_disponibile' };
  }
  if (!data.recognized || !data.parsed) return { esito: 'non_riconosciuto' };
  const article = String(data.parsed.article ?? '').trim();
  if (!article || SEVERAL.test(article)) return { esito: 'non_un_articolo' };
  if (!data.urn) return { esito: 'non_disponibile' };
  return { esito: 'articolo', urn: data.urn, label: data.display || text.trim() };
}
