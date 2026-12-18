import { legalFetch } from './legalFetch';
import type { ReadNorm, SpansAnswer } from '../utils/citationSpans';

/** The path and the contract of `conventions/contract/citations.json`. */
export const CITATION_SPANS_ROUTE = '/extract_citations_spans';
export const CITATIONS_CONTRACT = 'citations/1';

/** What the fingerprint is of (`article_text_surface`): the notes of the text, or the whole article. */
export type CitationSurface = 'note' | 'article';

interface SpansItem { sha256: string; context: Record<string, string | null> }

/** One request of up to the contract's 50 items; the answers come back in the order asked (or null: nothing usable). */
async function postItems(items: SpansItem[], signal: AbortSignal): Promise<SpansAnswer[] | null> {
  const response = await legalFetch(CITATION_SPANS_ROUTE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contract: CITATIONS_CONTRACT, items }),
    signal,
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { contract?: string; items?: SpansAnswer[] };
  return body.contract === CITATIONS_CONTRACT && Array.isArray(body.items) ? body.items : null;
}

/**
 * The core's answer for one served text, by its fingerprint: the text itself is never sent (G-623). `surface` is
 * the one the core served the fingerprint for (`article_text_surface`): asked for another, the answer is a different text's.
 */
export async function fetchCitationSpans(sha256: string, read: ReadNorm, surface: CitationSurface, signal: AbortSignal): Promise<SpansAnswer | null> {
  const items = await postItems([{
    sha256,
    context: {
      surface,
      tipo_atto: read.tipo_atto,
      numero_atto: read.numero_atto ?? null,
      data: read.data ?? null,
      numero_articolo: read.numero_articolo ?? null,
      allegato: read.allegato ?? null,
    },
  }], signal);
  return items?.[0] ?? null;
}

/**
 * The blocks of a decision in one request (surface `decision`: no act is named, the core reads none), each by its own
 * fingerprint. The answers are matched to the fingerprints by their `sha256`, so an order the core does not keep, or
 * a block that comes back missing, costs only that block.
 */
export async function fetchDecisionCitationSpans(sha256s: readonly string[], signal: AbortSignal): Promise<Map<string, SpansAnswer> | null> {
  const asked = [...new Set(sha256s)];
  if (asked.length === 0) return new Map();
  const items = await postItems(asked.map((sha256) => ({ sha256, context: { surface: 'decision' } })), signal);
  if (!items) return null;
  return new Map(items.filter((item) => asked.includes(item.sha256)).map((item) => [item.sha256, item]));
}

/** The contract's `max_items`: a request carries no more. */
export const CITATION_SPANS_MAX_ITEMS = 50;

/**
 * The glosses' and discussion messages' texts in requests of up to the contract's 50 items (surface `community`: the
 * core registered each text when it was written, so only the fingerprint is asked, with no act, as `decision`). The
 * answers are matched to the fingerprints by their `sha256`. A request that fails (an error status, a network failure)
 * costs only its own texts; null when none of them was answered.
 */
export async function fetchCommunityCitationSpans(sha256s: readonly string[], signal: AbortSignal): Promise<Map<string, SpansAnswer> | null> {
  const asked = [...new Set(sha256s)];
  if (asked.length === 0) return new Map();
  const answers = new Map<string, SpansAnswer>();
  let reached = false;
  for (let from = 0; from < asked.length; from += CITATION_SPANS_MAX_ITEMS) {
    const chunk = asked.slice(from, from + CITATION_SPANS_MAX_ITEMS);
    try {
      const items = await postItems(chunk.map((sha256) => ({ sha256, context: { surface: 'community' } })), signal);
      if (!items) continue;
      reached = true;
      for (const item of items) if (chunk.includes(item.sha256)) answers.set(item.sha256, item);
    } catch (failure) {
      // The reader went away: nothing more to ask. Any other failure costs this request's texts only.
      if (signal.aborted || (failure as { name?: string } | null)?.name === 'AbortError') throw failure;
    }
  }
  return reached ? answers : null;
}
