/**
 * A norm typed as a lawyer types it, read as the search reads it — one function for the search box
 * (`useSearchQuery`) and for «Analizza documento» (`documentCandidates.ts`), so the same words name the same norm
 * in both (design 2026-10-29-document-analysis §4.4). The client's parser first, with the user's aliases; the
 * server's resolver (`/parse_query`, `/parse_query_batch`) for what the client cannot make searchable.
 */
import type { CustomAlias } from '../types';
import { isSearchReady, parseLegalCitation, withoutPartClauses, type ParsedCitation } from './citationParser';
import { citesRegionalLaw, REGIONAL_LAW_REFUSAL } from './regionalLaw';
import { formerCode } from './codeVersions';
import { decreeLaw, SEVERAL_CITATIONS, twoCitations } from './secondCitation';

export interface NormQueryReading {
  /** The client parser's reading, with the user's aliases; null when it reads nothing. */
  citation: ParsedCitation | null;
  /** The reading names an act and an article: the search can run on it as it is. */
  ready: boolean;
  /** The words to ask the server about (trimmed), or null: the reading is ready, or the words are too short. */
  askServer: string | null;
  /** Why the words are read as nothing, in the API's sentence: a regional law (G-577), two whole citations. */
  refusal?: string;
}

/** The client half of the search's reading: pure, no request. */
export function readNormQuery(query: string, customAliases: CustomAlias[] = []): NormQueryReading {
  // Refused here, with no request: the API answers the same (`refusal: "regional_law"`).
  if (citesRegionalLaw(query)) return { citation: null, ready: false, askServer: null, refusal: REGIONAL_LAW_REFUSAL };
  // Two whole citations, as the API refuses them (`refusal: "several_citations"`).
  if (twoCitations(query ?? '')) return { citation: null, ready: false, askServer: null, refusal: SEVERAL_CITATIONS };
  const law = decreeLaw(query ?? '');
  // A name the user gave stays theirs, whatever number is beside it.
  const alone = customAliases.some(({ trigger }) => trigger.trim() && ` ${law.toLowerCase().replace(/[(),;]/g, ' ')} `.includes(` ${trigger.trim().toLowerCase()} `)) ? law : formerCode(law);
  const citation = alone.length >= 2 ? parseLegalCitation(alone, customAliases) : null;
  const ready = isSearchReady(citation);
  // The paragraph and the letter of an article are not asked to the server either: it does not read them.
  const trimmed = withoutPartClauses(alone);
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
  /** The acts an ambiguous name could mean («art. 1 tua»), each a reading of its own (`/parse_query` only). */
  ambiguous?: Array<{ name?: string; parsed?: ServerNormReading['parsed']; display?: string | null }>;
}

/** The sentence a refusal of the server's is shown with; null for the refusals the search does not say. */
export function refusalSentence(answer: ServerNormReading | null | undefined): string | null {
  return answer?.refusal === 'regional_law' ? REGIONAL_LAW_REFUSAL : answer?.refusal === 'several_citations' ? SEVERAL_CITATIONS : null;
}

/** The acts an ambiguous name could mean, each as a reading that opens as it is, with its citation. */
export function choicesFromServer(answer: ServerNormReading | null | undefined): Array<{ citation: ParsedCitation; display: string | null }> {
  return (answer?.ambiguous ?? []).flatMap((choice) => {
    const citation = citationFromServer({ recognized: true, parsed: choice.parsed });
    return citation ? [{ citation, display: choice.display || null }] : [];
  });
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
