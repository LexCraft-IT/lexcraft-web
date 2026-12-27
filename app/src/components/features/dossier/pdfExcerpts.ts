/**
 * «Solo le parti evidenziate e annotate» (spec 2026-10-13-dossier-pdf-decisions-design.md): the
 * passages a reader marked in a text, in reading order, each with the notes anchored in it, and a gap
 * where text was left out. Pure. Root rule 23: the passages are cut at the offsets `resolveAnchors`
 * gives over the projection the anchors were made on, and `textBetween` returns those characters
 * unchanged (a line break the projection hides comes back as one).
 */
import type { Annotation, Highlight } from '../../../types';
import { resolveAnchors, type ResolvedAnchor } from '../../../utils/articleAnnotations';
import { isAnchoredNote } from '../../../utils/decisionRender';

export type ExcerptPart =
  | { kind: 'gap' }
  | { kind: 'passage'; text: string; notes: string[] };

/** The gap marker the PDF prints where text was left out. */
export const EXCERPT_GAP = '[…]';

/**
 * The passages of a text of `length` projection characters: the highlights and the notes' anchors,
 * merged where they overlap or touch, in order, with a gap before the first, between two passages
 * and after the last wherever text lies between. A thread is not a mark and is ignored.
 */
export function excerptParts(
  length: number,
  anchors: readonly ResolvedAnchor[],
  textBetween: (from: number, to: number) => string,
): ExcerptPart[] {
  const marked = anchors
    .filter((a) => a.kind === 'highlight' || a.kind === 'note')
    .map((a) => ({ anchor: a, from: Math.max(0, a.start), to: Math.min(length, a.end) }))
    .filter((a) => a.from < a.to)
    .sort((x, y) => x.from - y.from || x.to - y.to);
  const ranges: Array<{ from: number; to: number; notes: string[] }> = [];
  for (const { anchor, from, to } of marked) {
    const last = ranges[ranges.length - 1];
    const range = last && from <= last.to ? last : undefined;
    if (range) range.to = Math.max(range.to, to);
    else ranges.push({ from, to, notes: [] });
    const owner = range ?? ranges[ranges.length - 1];
    if (anchor.kind === 'note' && !owner.notes.includes(anchor.note.text)) owner.notes.push(anchor.note.text);
  }
  const parts: ExcerptPart[] = [];
  let at = 0;
  for (const range of ranges) {
    if (range.from > at) parts.push({ kind: 'gap' });
    parts.push({ kind: 'passage', text: textBetween(range.from, range.to), notes: range.notes });
    at = range.to;
  }
  if (ranges.length > 0 && at < length) parts.push({ kind: 'gap' });
  return parts;
}

/**
 * An article's text between two projection offsets (`article_text` without its `\n`), cut from the
 * stored text itself: the `\n` inside the passage stay, the characters are the stored ones.
 */
export function articleTextBetween(raw: string): { length: number; textBetween: (from: number, to: number) => string } {
  // rawAt[i]: where the i-th projection character sits in `raw`.
  const rawAt: number[] = [];
  for (let i = 0; i < raw.length; i++) if (raw.charCodeAt(i) !== 10) rawAt.push(i);
  return {
    length: rawAt.length,
    textBetween: (from, to) => (from < to ? raw.slice(rawAt[from], rawAt[to - 1] + 1) : ''),
  };
}

const quoted = (text: string) => `«${text.replace(/\s+/g, ' ').trim()}»`;

export interface MarkedArticle {
  /** The text as the PDF prints it: tags out, every run of whitespace one space. */
  text: string;
  /** The highlights, as [from, to) offsets into `text`. */
  marks: Array<[number, number]>;
  /** The notes, in reading order, each with the words it is about when it has a passage. */
  notes: string[];
  /** The marks whose words are no longer in the text, as quoted passages. */
  unmatched: string[];
}

/** The reader's highlights and notes as lines, for a text they cannot be placed in: the words they are about, quoted. */
export function markLines(highlights: Highlight[], notes: Annotation[]): string[] {
  return [
    ...highlights.map((h) => quoted(h.text)),
    ...notes.map((n) => (isAnchoredNote(n) ? `Nota su ${quoted(n.anchorText ?? '')}: ${n.text}` : `Nota: ${n.text}`)),
  ];
}

/**
 * An article printed whole, with the reader's highlights and notes. The anchors are resolved over the projection they
 * were made on (root rule 23), then carried to the printed text, which has other spaces: the stored text never changes.
 */
export function markedArticle(raw: string, highlights: Highlight[], notes: Annotation[]): MarkedArticle {
  let text = '';
  // Of each projection character, where a mark that begins or ends on it begins or ends in `text`: a space or a tag
  // left out is in neither.
  const startsAt: number[] = [];
  const endsAt: number[] = [];
  let space = false;
  for (const piece of raw.matchAll(/<[^>]+>|[^]/g)) {
    const blank = piece[0].length > 1 || /\s/.test(piece[0]);
    if (!blank && space && text) text += ' ';
    for (const character of piece[0]) {
      if (character === '\n') continue;
      startsAt.push(blank && text ? text.length + 1 : text.length);
      endsAt.push(blank ? text.length : text.length + 1);
    }
    if (blank) space = true;
    else {
      text += piece[0];
      space = false;
    }
  }
  const range = (start: number, end: number): [number, number] => [Math.min(text.length, startsAt[start]), endsAt[end - 1]];
  const landed = resolveAnchors(raw.replace(/\n/g, ''), highlights, notes).filter((a) => a.end > a.start).sort((x, y) => x.start - y.start);
  const seen = new Set<string>();
  const marks: Array<[number, number]> = [];
  const placed: string[] = [];
  for (const a of landed) {
    if (a.kind === 'highlight') {
      seen.add(a.highlight.id);
      marks.push(range(a.start, a.end));
    } else if (a.kind === 'note' && !seen.has(a.note.id)) {
      seen.add(a.note.id);
      placed.push(`Nota su ${quoted(text.slice(...range(a.start, a.end)))}: ${a.note.text}`);
    }
  }
  const free = notes.filter((n) => !seen.has(n.id) && !isAnchoredNote(n)).map((n) => `Nota: ${n.text}`);
  return {
    text, marks, notes: [...placed, ...free],
    unmatched: markLines(highlights.filter((h) => !seen.has(h.id)), notes.filter((n) => !seen.has(n.id) && isAnchoredNote(n))),
  };
}
