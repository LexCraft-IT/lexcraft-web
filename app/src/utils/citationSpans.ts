/**
 * The citation spans the core gives for a text it served (citex, G-623, G-627), as marks the article's
 * renderer draws. The shape is `conventions/contract/citations.json`; offsets are UTF-16 units of
 * `article_text`, so `slice` reads them.
 *
 * Only the «AGGIORNAMENTO» notes are read today (G-626). There citex's links take the place of the
 * parser's: what citex found is drawn as citex read it, an explicit citation it missed keeps the
 * parser's link, and a bare article is a link only when the core gave it an act.
 */
import { extractCitations, formatCitationLabel, generateCacheKey, serializeCitation, type ParsedCitationData } from './citationMatcher';
import type { CitationMark } from './articleRender';

export interface SpanNorm {
  tipo_atto: string | null;
  data: string | null;
  numero_atto: string | null;
  numero_articolo: string | null;
  allegato: string | null;
}

export interface CitationSpan {
  id: string;
  start: number;
  end: number;
  text: string;
  kind: string;
  status: string;
  reason: string | null;
  norm: SpanNorm | null;
  deduced: { rule: string } | null;
}

export interface SpansAnswer {
  sha256: string;
  status: string;
  retry_after_ms?: number;
  region?: { start: number; end: number };
  spans?: CitationSpan[];
}

/** The act being read, as `norma_data` names it. */
export interface ReadNorm {
  tipo_atto: string;
  data?: string;
  numero_atto?: string;
  numero_articolo?: string;
  allegato?: string | null;
}

const escapeAttr = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const CLOSE = '</span>';

/** A link as `wrapCitationsInHtml` writes it (the decisions' reader skips it by this very start), reached by the keyboard too. */
function linkOpen(parsed: ParsedCitationData): string {
  return `<span class="citation-hover" role="link" tabindex="0" data-citation="${escapeAttr(serializeCitation(parsed))}"`
    + ` data-cache-key="${escapeAttr(generateCacheKey(parsed))}">`;
}

/** What was found and has nothing to open: marked, and left to the reader. */
const openReference = (title: string): string => `<span class="citation-open" title="${escapeAttr(title)}">`;

const REASONS: Record<string, string> = {
  act_named_elsewhere: "Riferimento trovato: l'atto non è indicato qui",
  ambiguous_abbreviation: 'Riferimento trovato: la sigla può indicare più atti',
  incomplete: 'Riferimento trovato: mancano la data o il numero dell’atto',
};

/** The norm a span names, as the app's citations carry it. A code named without its number is the act being read, when it is that one. */
function parsedOf(norm: SpanNorm, deduced: boolean, read: ReadNorm): ParsedCitationData | null {
  if (!norm.tipo_atto) return null;
  const same = norm.tipo_atto === read.tipo_atto && !norm.numero_atto;
  const number = norm.numero_atto ?? (same ? read.numero_atto : undefined);
  const date = norm.data ?? (same ? read.data : undefined);
  return {
    act_type: norm.tipo_atto,
    ...(number ? { act_number: number } : {}),
    ...(date ? { date } : {}),
    article: norm.numero_articolo ?? '',
    confidence: deduced ? 0.7 : 0.95,
    ...(norm.allegato && !same ? { annex: norm.allegato } : {}),
    ...(deduced ? { fromContext: true } : {}),
  };
}

function openOf(span: CitationSpan, read: ReadNorm): string | null {
  // Decisions are linked by their own reader; «tale norma» and what is no source of law stay plain text.
  if (span.kind !== 'norma' && span.kind !== 'rinvio') return null;
  if ((span.status === 'resolved' || span.status === 'deduced') && span.norm) {
    const parsed = parsedOf(span.norm, span.status === 'deduced', read);
    if (!parsed) return null;
    // An act with no article is recognised, but the app opens articles: its name, and no link.
    return parsed.article ? linkOpen(parsed) : openReference(formatCitationLabel(parsed));
  }
  if (span.status === 'identified') return openReference('Atto riconosciuto: il testo non è disponibile in LexCraft');
  return openReference(REASONS[span.reason ?? ''] ?? 'Riferimento trovato, atto non riconosciuto');
}

/**
 * The marks of a `ready` answer, or null when the reader keeps its own parser everywhere: an answer
 * not ready, or read on other words than the notes of this text (`notes`, where they begin).
 * `dropped`: the spans whose text is not the slice, or that leave the region or overlap.
 */
export function citationMarks(
  raw: string, notes: number | null, answer: SpansAnswer | null, read: ReadNorm,
): { marks: CitationMark[]; dropped: number } | null {
  if (answer?.status !== 'ready' || !answer.region || !Array.isArray(answer.spans) || notes === null) return null;
  const { start: from, end: to } = answer.region;
  if (from < notes || from > to || to !== raw.length) return null;
  const marks: CitationMark[] = [];
  const taken: Array<[number, number]> = [];
  let dropped = 0;
  let last = from;
  for (const span of [...answer.spans].sort((a, b) => a.start - b.start)) {
    if (span.start < last || span.end > to || !span.text || raw.slice(span.start, span.end) !== span.text) {
      dropped += 1;
      continue;
    }
    last = span.end;
    taken.push([span.start, span.end]);
    const open = openOf(span, read);
    if (open) marks.push({ start: span.start, end: span.end, open, close: CLOSE });
  }
  // With no act being read the parser gives no bare article to anyone: that is the core's rule now.
  for (const match of extractCitations(raw.slice(from, to))) {
    const start = from + match.startIndex;
    const end = from + match.endIndex;
    if (taken.some(([a, b]) => start < b && end > a)) continue;
    marks.push({ start, end, open: linkOpen(match.parsed), close: CLOSE });
  }
  return { marks, dropped };
}
