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

const TOKEN = /(-?)"([^"]*)"|([+-]?)([^\s"]+)/g;

export function readExpertSyntax(input: string): MaskReading {
  const text = input.trim();
  if (!text) return { error: 'Scrivi le parole da cercare.' };
  if ((text.match(/"/g) ?? []).length % 2 === 1) return { error: 'Una frase tra virgolette non è chiusa.' };
  const tutte: string[] = [];
  const nessuna: string[] = [];
  const frasi: string[] = [];
  for (const m of text.matchAll(TOKEN)) {
    if (m[2] !== undefined) {
      const phrase = m[2].trim().replace(/\s+/g, ' ');
      if (!phrase) continue;
      if (m[1] === '-') nessuna.push(...phrase.split(' '));
      else frasi.push(phrase);
    } else if (m[4]) {
      const word = m[4];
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
  return { mask };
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
