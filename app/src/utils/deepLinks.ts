import type { NormaVisitata, SearchParams } from '../types';
import { partOf } from './articleParts';
import { uniqueArticleIdFromNorma } from './normaKeys';

const SEARCH_PARAM = 'norma';

function encodeUtf8(value: string): string {
  return btoa(unescape(encodeURIComponent(value)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function decodeUtf8(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
  return decodeURIComponent(escape(atob(padded)));
}

/** The value of `?norma=` for a search and the article it focuses: what the share link and the reading's address carry. */
export function encodeSearchDeepLink(params: SearchParams, articleId?: string): string {
  return encodeUtf8(JSON.stringify({ params, articleId }));
}

export function buildSearchDeepLink(params: SearchParams, articleId?: string): string {
  const url = new URL(window.location.href);
  url.pathname = '/';
  url.search = '';
  url.searchParams.set(SEARCH_PARAM, encodeSearchDeepLink(params, articleId));
  return url.toString();
}

/** The search that reopens an article as it is read: its act, its number, its annex, its version and its part. */
export function searchParamsOfArticle(normaData: NormaVisitata): SearchParams {
  return {
    act_type: normaData.tipo_atto,
    act_number: normaData.numero_atto || '',
    date: normaData.data || '',
    article: normaData.numero_articolo,
    annex: normaData.allegato,
    version: (normaData.versione as 'vigente' | 'originale') || 'vigente',
    version_date: normaData.data_versione || '',
    ...(partOf(normaData.parte) ? { parte: partOf(normaData.parte) } : {}),
  };
}

/** The `?norma=` value of an article read: the same as its «Condividi link». */
export function articleDeepLinkValue(normaData: NormaVisitata): string {
  return encodeSearchDeepLink(searchParamsOfArticle(normaData), uniqueArticleIdFromNorma(normaData));
}

export function parseSearchDeepLink(value: string): { params: SearchParams; articleId?: string } | null {
  try {
    const decoded = JSON.parse(decodeUtf8(value)) as { params?: SearchParams; articleId?: string };
    if (!decoded.params?.act_type || !decoded.params.article && !decoded.params.act_number) return null;
    return { params: decoded.params, articleId: decoded.articleId };
  } catch {
    return null;
  }
}

/**
 * The voice of «A margine» a link asks to find open (T188): `?norma=…&voce=glosse` — «Vedi tutta la discussione» from
 * the app opens the web on the article with its glosses in view. Read by the article the address names, once.
 */
export const VOICE_PARAM = 'voce';
export const GLOSSES_VOICE = 'glosse';

/** The address of an article read, with its glosses open: the app's «Vedi tutta la discussione». */
export function articleGlossesPath(normaData: NormaVisitata): string {
  return `/?${SEARCH_PARAM}=${articleDeepLinkValue(normaData)}&${VOICE_PARAM}=${GLOSSES_VOICE}`;
}

/** Whether the page's address asks this article's glosses open. */
export function addressAsksGlosses(search: string, normaData: NormaVisitata): boolean {
  const params = new URLSearchParams(search);
  return params.get(VOICE_PARAM) === GLOSSES_VOICE && params.get(SEARCH_PARAM) === articleDeepLinkValue(normaData);
}

export { SEARCH_PARAM };
