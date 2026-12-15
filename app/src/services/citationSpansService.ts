import { legalFetch } from './legalFetch';
import type { ReadNorm, SpansAnswer } from '../utils/citationSpans';

/** The path and the contract of `conventions/contract/citations.json`. */
export const CITATION_SPANS_ROUTE = '/extract_citations_spans';
export const CITATIONS_CONTRACT = 'citations/1';

/** The core's answer for one served text, by its fingerprint: the text itself is never sent (G-623). */
export async function fetchCitationSpans(sha256: string, read: ReadNorm, signal: AbortSignal): Promise<SpansAnswer | null> {
  const response = await legalFetch(CITATION_SPANS_ROUTE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contract: CITATIONS_CONTRACT,
      items: [{
        sha256,
        context: {
          surface: 'note',
          tipo_atto: read.tipo_atto,
          numero_atto: read.numero_atto ?? null,
          data: read.data ?? null,
          numero_articolo: read.numero_articolo ?? null,
          allegato: read.allegato ?? null,
        },
      }],
    }),
    signal,
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { contract?: string; items?: SpansAnswer[] };
  return body.contract === CITATIONS_CONTRACT ? body.items?.[0] ?? null : null;
}
