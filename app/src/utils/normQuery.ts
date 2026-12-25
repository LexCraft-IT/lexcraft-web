/**
 * A norm typed as a lawyer types it, read as the search reads it — one function for the search box
 * (`useSearchQuery`) and for «Analizza documento» (`documentCandidates.ts`), so the same words name the same norm
 * in both (design 2026-10-29-document-analysis §4.4). The client's parser first, with the user's aliases; the
 * server's resolver (`/parse_query`, `/parse_query_batch`) for what the client cannot make searchable.
 */
import type { CustomAlias } from '../types';
import { citationsTyped, isSearchReady, parseLegalCitation, withoutPartClauses, type ParsedCitation } from './citationParser';
import { citesRegionalLaw, REGIONAL_LAW_REFUSAL } from './regionalLaw';

export interface NormQueryReading {
  /** The client parser's reading, with the user's aliases; null when it reads nothing. */
  citation: ParsedCitation | null;
  /** The reading names an act and an article: the search can run on it as it is. */
  ready: boolean;
  /** The words to ask the server about (trimmed), or null: the reading is ready, or the words are too short. */
  askServer: string | null;
  /** Why the words are read as nothing, in the API's sentence: a regional law (G-577). */
  refusal?: string;
  /**
   * Two articles or two acts (`several`), or words that may name another act (`unsure`): the reading is the server's, and
   * without its answer nothing opens.
   */
  asked?: 'several' | 'unsure';
}

/** More than one citation, and the server names none of them. */
export const SEVERAL_CITATIONS = 'Ho trovato più citazioni: scrivine una sola.';
/** The server did not answer, and the browser alone would guess. */
export const CITATIONS_NOT_CHECKED = 'Qui possono esserci più citazioni e il server non risponde: riprova, o scrivine una sola, per esempio «art. 2043 c.c.».';

/** The client half of the search's reading: pure, no request. */
export function readNormQuery(query: string, customAliases: CustomAlias[] = []): NormQueryReading {
  // Refused here, with no request: the API answers the same (`refusal: "regional_law"`).
  if (citesRegionalLaw(query)) return { citation: null, ready: false, askServer: null, refusal: REGIONAL_LAW_REFUSAL };
  const citation = query && query.length >= 2 ? parseLegalCitation(query, customAliases) : null;
  const typed = (query ?? '').trim();
  const held = typed.length >= 3 ? citationsTyped(typed, customAliases) : 'one';
  if (held === 'several') {
    // A name of the user's own is not the server's to read: it would see one citation of two.
    const own = citation?.fromAlias || customAliases.some(({ trigger }) => trigger.trim() && typed.toLowerCase().includes(trigger.trim().toLowerCase()));
    return { citation: null, ready: false, askServer: own ? null : typed, asked: 'several', ...(own ? { refusal: SEVERAL_CITATIONS } : {}) };
  }
  const ready = isSearchReady(citation);
  // The paragraph and the letter of an article are not asked to the server either: it does not read them.
  const trimmed = withoutPartClauses(query ?? '');
  if (held === 'unsure' && ready && !citation?.fromAlias) return { citation: null, ready: false, askServer: typed, asked: 'unsure' };
  return { citation, ready, askServer: !ready && trimmed.length >= 3 ? trimmed : null };
}

/** One answer of `/parse_query` or of `/parse_query_batch`, as far as the reading goes. */
export interface ServerNormReading {
  recognized?: boolean;
  parsed?: {
    act_type?: string | null;
    act_number?: string | null;
    date?: string | null;
    article?: string | null;
    annex?: string | null;
    comma?: string | null;
  } | null;
  /** Why the words name nothing: «regional_law» (G-577), a recital's reasons. */
  refusal?: string;
  /** The one line to show with the reading: a dated name («tuir») and the act it names (G-577). */
  notice?: string;
  /** The acts an ambiguous name could mean («art. 1 tua»), or the citations of words that hold several, each a reading of its own (`/parse_query` only). */
  ambiguous?: Array<{ name?: string; parsed?: ServerNormReading['parsed']; display?: string | null }>;
}

/** The sentence a refusal of the server's is shown with; null for the refusals the search does not say. */
export function refusalSentence(answer: ServerNormReading | null | undefined): string | null {
  return answer?.refusal === 'regional_law' ? REGIONAL_LAW_REFUSAL : null;
}

/** The acts an ambiguous name could mean, or the citations the words hold, each as a reading that opens as it is, with its citation. */
export function choicesFromServer(answer: ServerNormReading | null | undefined): Array<{ citation: ParsedCitation; display: string | null }> {
  return (answer?.ambiguous ?? []).flatMap((choice) => {
    const citation = citationFromServer({ recognized: true, parsed: choice.parsed });
    return citation ? [{ citation, display: choice.display || null }] : [];
  });
}

/** A choice as its row says it: «art. 2043, c.c.», «artt. 2, 3, Cost.», or the act alone. */
export function choiceLabel(citation: ParsedCitation, act: string): string {
  if (!citation.article) return act;
  return `${citation.article.includes(',') ? 'artt.' : 'art.'} ${citation.article.replace(/,/g, ', ')}, ${act}`;
}

/** The server's reading as the client's shape; null when it names no act type. */
export function citationFromServer(answer: ServerNormReading | null | undefined): ParsedCitation | null {
  const parsed = answer?.recognized ? answer.parsed : null;
  if (!parsed?.act_type) return null;
  return {
    act_type: parsed.act_type,
    act_number: parsed.act_number || undefined,
    date: parsed.date || undefined,
    article: parsed.article || undefined,
    annex: parsed.annex || undefined,
    ...(parsed.comma ? { comma: parsed.comma } : {}),
    // Named by the server's curated tables, not guessed.
    confidence: 0.9,
  };
}

/** The client wins when its own reading is already searchable; otherwise the server fills in. */
export function preferredReading(local: ParsedCitation | null, server: ParsedCitation | null): ParsedCitation | null {
  return isSearchReady(local) ? local : server ?? local;
}
