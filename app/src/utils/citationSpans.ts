/**
 * The citation spans the core gives for a text it served (citex, G-623, G-627), as marks the article's
 * renderer draws. The shape is `conventions/contract/citations.json`; offsets are UTF-16 units of
 * `article_text`, so `slice` reads them.
 *
 * Two surfaces are read (G-626, T204). On `note` only the «AGGIORNAMENTO» notes are citex's: there its links take
 * the place of the parser's. On `article` the answer's region is the whole text, and every norm link of the article
 * is citex's. Either way what citex found is drawn as citex read it, an explicit citation it missed keeps the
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
  /** The span in its block's projection (a decision's block: stripped at its edges, every \n removed), UTF-16 units. */
  projection_start?: number;
  projection_end?: number;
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

export const CLOSE = '</span>';

/**
 * A link as `wrapCitationsInHtml` writes it (the decisions' reader skips it by this very start), reached by the
 * keyboard too. A deduced one is the same link, drawn with a dashed rule (`.citation-deduced`) and the rule that gave
 * its act in `data-deduced-rule`: the act is not written beside the article, and the reader may see it.
 */
export function linkOpen(parsed: ParsedCitationData, deduced = false): string {
  const rule = deduced && parsed.deducedRule ? ` data-deduced-rule="${escapeAttr(parsed.deducedRule)}"` : '';
  return `<span class="citation-hover${deduced ? ' citation-deduced' : ''}" role="link" tabindex="0"`
    + ` data-citation="${escapeAttr(serializeCitation(parsed))}" data-cache-key="${escapeAttr(generateCacheKey(parsed))}"${rule}>`;
}

/** What was found and has nothing to open: marked, and left to the reader. */
const openReference = (title: string): string => `<span class="citation-open" title="${escapeAttr(title)}">`;

const REASONS: Record<string, string> = {
  act_named_elsewhere: "Riferimento trovato: l'atto non è indicato qui",
  ambiguous_abbreviation: 'Riferimento trovato: la sigla può indicare più atti',
  incomplete: 'Riferimento trovato: mancano la data o il numero dell’atto',
  not_certain: 'Riferimento trovato: l’atto non è certo',
};

/**
 * The norm a span names, as the app's citations carry it. A code named without its number is the act being read, when
 * it is that one. `deduced`: the rule that gave the act, for a span the core deduced (null for a resolved one).
 */
function parsedOf(norm: SpanNorm, deduced: { rule?: string } | null, read: ReadNorm | null): ParsedCitationData | null {
  if (!norm.tipo_atto) return null;
  const same = Boolean(read) && norm.tipo_atto === read?.tipo_atto && !norm.numero_atto;
  const number = norm.numero_atto ?? (same ? read?.numero_atto : undefined);
  const date = norm.data ?? (same ? read?.data : undefined);
  return {
    act_type: norm.tipo_atto,
    ...(number ? { act_number: number } : {}),
    ...(date ? { date } : {}),
    article: norm.numero_articolo ?? '',
    confidence: deduced ? 0.7 : 0.95,
    ...(norm.allegato && !same ? { annex: norm.allegato } : {}),
    ...(deduced ? { fromContext: true } : {}),
    ...(deduced?.rule ? { deducedRule: deduced.rule } : {}),
  };
}

/**
 * What a span is, before it is drawn as HTML or as React nodes: a link to open (a deduced one dashed) or a mark that has
 * nothing to open, with the reason it says on hover (`title`). Null: plain text.
 */
export type SpanDrawing = { link: ParsedCitationData; deduced: boolean } | { title: string };

/** `read`: the act being read; null where there is none (a decision names no act, and no bare article is given to one). */
export function drawingOf(span: CitationSpan, read: ReadNorm | null): SpanDrawing | null {
  // Decisions are linked by their own reader; «tale norma» and what is no source of law stay plain text.
  if (span.kind !== 'norma' && span.kind !== 'rinvio') return null;
  if ((span.status === 'resolved' || span.status === 'deduced') && span.norm) {
    const deduced = span.status === 'deduced';
    const parsed = parsedOf(span.norm, deduced ? span.deduced ?? {} : null, read);
    if (!parsed) return null;
    // An act with no article is recognised, but the app opens articles: its name, and no link.
    return parsed.article ? { link: parsed, deduced } : { title: formatCitationLabel(parsed) };
  }
  if (span.status === 'identified') return { title: 'Atto riconosciuto: il testo non è disponibile in LexCraft' };
  return { title: REASONS[span.reason ?? ''] ?? 'Riferimento trovato, atto non riconosciuto' };
}

/** What a span is drawn as: its opening tag, and for a link the citation it opens (the panel of references reads it). */
export interface Drawn { open: string; link?: ParsedCitationData }

/** `read`: the act being read; null where there is none (a decision names no act, and no bare article is given to one). */
export function openOf(span: CitationSpan, read: ReadNorm | null): Drawn | null {
  const drawing = drawingOf(span, read);
  if (!drawing) return null;
  return 'link' in drawing ? { open: linkOpen(drawing.link, drawing.deduced), link: drawing.link } : { open: openReference(drawing.title) };
}

/** A link the marks draw: where it starts in the text, and the citation it opens. */
export interface DrawnLink { start: number; parsed: ParsedCitationData }

/**
 * The marks of a `ready` answer, or null when the reader keeps its own parser everywhere: an answer
 * not ready, or read on other words than this text's: neither the whole text (`whole`: the surface `article`) nor
 * a region inside its notes (`notes`, where they begin).
 * `dropped`: the spans whose text is not the slice, or that leave the region or overlap.
 * `whole`: the answer read the whole text, so every norm link of the article comes from the marks.
 * `links`: the links the marks draw, in the text's order (`crossActReferencesOfLinks`).
 *
 * Over the whole text the parser fills what citex left untouched, bare articles included: before the update notes it
 * takes the act being read (as `wrapCitationsInHtml` always did), in the notes none (their bare articles are the amending
 * acts', which the core joined to its spans). A span citex returned, whatever its status, is never filled over.
 */
export function citationMarks(
  raw: string, notes: number | null, answer: SpansAnswer | null, read: ReadNorm,
): { marks: CitationMark[]; dropped: number; whole: boolean; links: DrawnLink[] } | null {
  if (answer?.status !== 'ready' || !answer.region || !Array.isArray(answer.spans)) return null;
  const { start: from, end: to } = answer.region;
  const whole = from === 0 && to === raw.length;
  if (!whole && (notes === null || from < notes || from > to || to !== raw.length)) return null;
  const marks: CitationMark[] = [];
  const links: DrawnLink[] = [];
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
    const drawn = openOf(span, read);
    if (!drawn) continue;
    marks.push({ start: span.start, end: span.end, open: drawn.open, close: CLOSE });
    if (drawn.link) links.push({ start: span.start, parsed: drawn.link });
  }
  // The notes' region alone has no act being read for the parser: it gives no bare article there, the core's rule.
  const parts: Array<[number, number, ReadNorm | undefined]> = whole && notes !== null && notes < to
    ? [[from, notes, read], [notes, to, undefined]]
    : [[from, to, whole ? read : undefined]];
  for (const [partFrom, partTo, act] of parts) {
    for (const match of extractCitations(raw.slice(partFrom, partTo), act)) {
      const start = partFrom + match.startIndex;
      const end = partFrom + match.endIndex;
      if (taken.some(([a, b]) => start < b && end > a)) continue;
      marks.push({ start, end, open: linkOpen(match.parsed), close: CLOSE });
      links.push({ start, parsed: match.parsed });
    }
  }
  return { marks, dropped, whole, links: links.sort((a, b) => a.start - b.start) };
}
