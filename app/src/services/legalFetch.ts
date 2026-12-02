/**
 * `fetch` for the scraping API: the Python routes (/fetch_*, /stream_article_text,
 * /export_pdf, /parse_query, /health/detailed …).
 *
 * In production the ingress asks the server whether the caller is signed in before it
 * lets such a request through. The session is the cookie the browser sends by itself
 * (A.1); this is the one place that adds what else those calls need: the web's header on a
 * request that changes something (the server's CSRF guard, through the ingress's check),
 * and the end of the session on a 401, as in api.ts. It hands back fetch's own Response,
 * so a caller reading a stream (`stream_article_text`) or a file (`export_pdf`) gets
 * exactly what fetch gives.
 *
 * Every call to those routes goes through here. `/version` and `/health` are the two the
 * ingress leaves open and need nothing. legalFetch.guard.test.ts fails on a bare fetch
 * to any other, which would work in development and be refused in production.
 */
import { WEB_CLIENT_HEADER, handleUnauthenticated } from './api';

function withWebHeader(headers: HeadersInit | undefined): HeadersInit {
  if (!headers) return { [WEB_CLIENT_HEADER]: 'web' };
  if (headers instanceof Headers) {
    const copy = new Headers(headers);
    copy.set(WEB_CLIENT_HEADER, 'web');
    return copy;
  }
  if (Array.isArray(headers)) {
    return [...headers.filter(([name]) => name.toLowerCase() !== WEB_CLIENT_HEADER.toLowerCase()), [WEB_CLIENT_HEADER, 'web']];
  }
  return { ...headers, [WEB_CLIENT_HEADER]: 'web' };
}

export async function legalFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  const write = method !== 'GET' && method !== 'HEAD';
  // A read goes with the caller's own init untouched.
  const response = await fetch(input, write ? { ...init, headers: withWebHeader(init.headers) } : init);
  // The session is over: as in api.ts, everything of the person goes and the sign-in page opens.
  if (response.status === 401) handleUnauthenticated();
  return response;
}
