/**
 * Fill-in-the-blank cards (Learn community cards spec §3.1, §5): the question is a text with one to five gaps written
 * `[[word]]`, alternatives as `[[word|other]]`. This is the client's twin of the server's `lingo/cloze.ts`: the form
 * checks what the server would refuse, the preview and the review draw the gaps as blanks, and the review checks an
 * answer at once for immediate feedback. The server still decides: it re-checks every answer it is sent.
 *
 * The text is the user's: a plain scanner, no regular expression on it.
 */

export const CLOZE_LIMITS = { gaps: { min: 1, max: 5 }, alternatives: 4, gapLength: 80 } as const;

export type ClozePart = { text: string } | { gap: string[] };
export interface Cloze {
  parts: ClozePart[];
  /** The alternatives of each gap, in the order they appear. */
  gaps: string[][];
}
export type ClozeResult = { ok: true; cloze: Cloze } | { ok: false; error: string };

const OPEN = '[[';
const CLOSE = ']]';

/** Reads the gaps of `text`, or says in Italian why it is not a fill-in-the-blank text. */
export function parseCloze(text: string): ClozeResult {
  const parts: ClozePart[] = [];
  const gaps: string[][] = [];
  let i = 0;
  let plain = '';
  while (i < text.length) {
    if (text.startsWith(CLOSE, i)) return { ok: false, error: 'C’è una «]]» senza la sua «[[».' };
    if (!text.startsWith(OPEN, i)) {
      plain += text[i];
      i += 1;
      continue;
    }
    const end = text.indexOf(CLOSE, i + OPEN.length);
    if (end === -1) return { ok: false, error: 'C’è una «[[» senza la sua «]]».' };
    const inner = text.slice(i + OPEN.length, end);
    if (inner.includes(OPEN)) return { ok: false, error: 'Una lacuna non può contenerne un’altra.' };
    const alternatives = inner.split('|').map((a) => a.trim());
    if (alternatives.some((a) => a.length === 0)) return { ok: false, error: 'Ogni lacuna ha almeno una parola, e nessuna alternativa è vuota.' };
    if (alternatives.length > CLOZE_LIMITS.alternatives) {
      return { ok: false, error: `Una lacuna ha al massimo ${CLOZE_LIMITS.alternatives} alternative.` };
    }
    if (alternatives.some((a) => a.length > CLOZE_LIMITS.gapLength)) {
      return { ok: false, error: `Ogni alternativa ha al massimo ${CLOZE_LIMITS.gapLength} caratteri.` };
    }
    if (plain) parts.push({ text: plain });
    plain = '';
    parts.push({ gap: alternatives });
    gaps.push(alternatives);
    i = end + CLOSE.length;
  }
  if (plain) parts.push({ text: plain });
  if (gaps.length < CLOZE_LIMITS.gaps.min) return { ok: false, error: 'Segna almeno una lacuna con [[parola]].' };
  if (gaps.length > CLOZE_LIMITS.gaps.max) return { ok: false, error: `Al massimo ${CLOZE_LIMITS.gaps.max} lacune per scheda.` };
  return { ok: true, cloze: { parts, gaps } };
}

/** The text with each gap filled by its first alternative: what the server writes as the answer when the author gives none. */
export function fillCloze(cloze: Cloze): string {
  return cloze.parts.map((part) => ('text' in part ? part.text : part.gap[0])).join('');
}

const FINAL_PUNCTUATION = new Set(['.', ',', ';', ':', '!', '?']);

/** Spaces collapsed to one and trimmed, by a scan (no pattern on the user's text). */
function collapseSpaces(text: string): string {
  const words: string[] = [];
  let word = '';
  for (const char of text) {
    if (char.trim() === '') {
      if (word) words.push(word);
      word = '';
    } else {
      word += char;
    }
  }
  if (word) words.push(word);
  return words.join(' ');
}

/**
 * How two answers are compared (spec §5): Unicode NFC, lower case (Italian), spaces collapsed and trimmed, final
 * punctuation dropped. Accents count: «e» is not «è». The same rule as the server's.
 */
export function normaliseAnswer(answer: string): string {
  let s = collapseSpaces(answer.normalize('NFC').toLocaleLowerCase('it'));
  while (s.length > 0 && FINAL_PUNCTUATION.has(s[s.length - 1])) s = s.slice(0, -1).trimEnd();
  return s;
}

export interface ClozeCheck {
  /** Every gap is right. */
  esatta: boolean;
  /** Each gap right or wrong, in order. */
  lacune: boolean[];
}

/** Whether each answer matches its gap, and whether all do. Null when the number of answers is not the gaps'. */
export function checkCloze(cloze: Cloze, answers: readonly string[]): ClozeCheck | null {
  if (answers.length !== cloze.gaps.length) return null;
  const lacune = cloze.gaps.map((alternatives, k) => {
    const given = normaliseAnswer(answers[k]);
    return given.length > 0 && alternatives.some((a) => normaliseAnswer(a) === given);
  });
  return { esatta: lacune.every(Boolean), lacune };
}

export type ClozePiece = { kind: 'text'; text: string } | { kind: 'gap'; index: number };

/**
 * A question's text as pieces for drawing: plain text, and each gap by its number. Lenient, for the form's preview
 * while the author types and for a review that must never show a gap's words: every `[[...]]` pair becomes a blank,
 * whatever it holds, and what is left unpaired stays plain text. On a valid text it agrees with `parseCloze`.
 */
export function clozePieces(text: string): ClozePiece[] {
  const pieces: ClozePiece[] = [];
  let index = 0;
  let from = 0;
  while (from < text.length) {
    const open = text.indexOf(OPEN, from);
    const close = open === -1 ? -1 : text.indexOf(CLOSE, open + OPEN.length);
    if (open === -1 || close === -1) break;
    if (open > from) pieces.push({ kind: 'text', text: text.slice(from, open) });
    pieces.push({ kind: 'gap', index: index++ });
    from = close + CLOSE.length;
  }
  if (from < text.length) pieces.push({ kind: 'text', text: text.slice(from) });
  return pieces;
}
