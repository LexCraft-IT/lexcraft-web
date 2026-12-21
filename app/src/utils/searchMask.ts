/**
 * The masks of a legal database (design 2026-12-12-case-law-search §C; G-738 «Anche la sintassi per esperti»): what
 * must be in a decision, as the route takes it (`maschera`: «tutte» every word, «frase» these words in order,
 * «nessuna» none of these words). The expert syntax is read here into the same three fields, so the source only ever
 * receives words: `+parola` or a bare word (must be there), `-parola` (must not), `"frase esatta"`. Only one phrase
 * goes to the route; a second quoted phrase is an error said in words, never sent.
 */
export interface SearchMask {
  tutte?: string;
  frase?: string;
  nessuna?: string;
}

export type MaskReading = { mask: SearchMask } | { error: string };

/** What the sources take in a field (core #898's route): more is refused there, never cut. */
export const MASK_MAX_CHARS = 80;
export const MASK_MAX_WORDS = 12;
const LIMIT_ERROR = `Al massimo ${MASK_MAX_WORDS} parole e ${MASK_MAX_CHARS} caratteri per campo.`;

const TOKEN = /([+-]?)"([^"]*)"|([+-]?)([^\s"]+)/g;
// Quotes as Word and the Italian keyboard type them, read as the straight one (the review of #148: “…” and «…»
// pasted from a document became loose words, and the line «Maschera: …» showed them as typed).
const QUOTES = /[“”„‟«»]/g;
const HAS_WORD = /[\p{L}\p{N}]/u;

/** Whether a field stays within what the sources take. */
export function withinMaskLimits(field: string | undefined): boolean {
  const text = (field ?? '').trim();
  return text.length <= MASK_MAX_CHARS && (text ? text.split(/\s+/).length : 0) <= MASK_MAX_WORDS;
}

/** The limits' error for a mask, or null when every field is within them. */
export function maskLimitError(mask: SearchMask): string | null {
  return [mask.tutte, mask.frase, mask.nessuna].every(withinMaskLimits) ? null : LIMIT_ERROR;
}

export function readExpertSyntax(input: string): MaskReading {
  const text = input.replace(QUOTES, '"').trim();
  if (!text) return { error: 'Scrivi le parole da cercare.' };
  if ((text.match(/"/g) ?? []).length % 2 === 1) return { error: 'Una frase tra virgolette non è chiusa.' };
  const tutte: string[] = [];
  const nessuna: string[] = [];
  const frasi: string[] = [];
  for (const m of text.matchAll(TOKEN)) {
    if (m[2] !== undefined) {
      const phrase = m[2].trim().replace(/\s+/g, ' ');
      if (!phrase) continue;
      // the sources exclude words, not a phrase: excluding each of its words would drop far more than asked
      if (m[1] === '-') return { error: 'Si escludono solo parole singole: togli le virgolette dopo il «-».' };
      frasi.push(phrase);
    } else if (m[4]) {
      const word = m[4];
      // a lone «+» or «-», or punctuation alone, is no word
      if (!HAS_WORD.test(word)) continue;
      if (m[3] === '-') nessuna.push(word);
      else tutte.push(word);
    }
  }
  if (frasi.length > 1) return { error: 'Si può cercare una sola frase esatta alla volta.' };
  if (tutte.length === 0 && frasi.length === 0) return { error: 'Serve almeno una parola da trovare, non solo parole da escludere.' };
  const mask: SearchMask = {};
  if (tutte.length) mask.tutte = tutte.join(' ');
  if (frasi.length) mask.frase = frasi[0];
  if (nessuna.length) mask.nessuna = nessuna.join(' ');
  const limits = maskLimitError(mask);
  return limits ? { error: limits } : { mask };
}

/** The mask as the expert syntax writes it, for the field and for the window's title. */
export function writeExpertSyntax(mask: SearchMask): string {
  return [
    ...(mask.tutte?.trim() ? mask.tutte.trim().split(/\s+/) : []),
    ...(mask.frase?.trim() ? [`"${mask.frase.trim()}"`] : []),
    ...(mask.nessuna?.trim() ? mask.nessuna.trim().split(/\s+/).map((w) => `-${w}`) : []),
  ].join(' ');
}

/** Whether the form's fields hold a word to look for. */
export function maskHasWords(mask: SearchMask): boolean {
  return Boolean(mask.tutte?.trim() || mask.frase?.trim());
}
