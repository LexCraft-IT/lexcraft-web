/**
 * Two whole citations in the words of one search, each with its article and its act (25 December 2026).
 *
 * «art. 7 l. 241/1990 e art. 2043 c.c.» opened art. 7 of the codice civile: two citations read as one name an article
 * nobody wrote. `twoCitations` only refuses: it never reads one, and any words it does not know are left to the parser.
 *
 * A twin of the API's `visualex_api/tools/second_citation.py`: keep the two in step.
 */

/** What the search says of two citations, and the API's `refusal: "several_citations"`. */
export const SEVERAL_CITATIONS = 'Ho trovato più citazioni: scrivine una sola.';

const MAX_CHARS = 500;
const SUFFIX = String.raw`(?:[ -]?(?:bis|ter|quater|quinquies|quinques|sexies|septies|octies|novies|nonies|[a-z]{0,7}decies|vicies|[a-z]{2,6}vicies)\b)`;
const NUMBER = String.raw`\d{1,4}${SUFFIX}*(?:\.\d{1,2})?(?![\d/])`;
const ORDINAL = String.raw`(?:prim|second|terz|quart|quint|sest|settim|ottav|non|decim|ultim|penultim)[oaie]|[ivx]+`;
const PART = String.raw`(?:comm[ai]\b|co\b\.?|cpv\b\.?|capovers[oi]\b|period[oi]\b)`;
const REST = String.raw`(?:(?: ?,(?: e)?| ed?| a| ?-) ?${NUMBER}(?! ?[°º]| (?:comma|co\.|cpv)(?! ?\d))|(?: ?,| ed?)? ?(?:(?:comm[ai]|co\b\.?|c\.(?= ?\d)|nn?\b\.?|numer[oi]`
  + String.raw`|parr?\b\.?|paragraf[oi]|§) ?\d{1,4}${SUFFIX}?[°º)]?(?![\d/])|(?:comma|co\.) (?:${ORDINAL})\b|(?:${ORDINAL})(?:(?: ?,| e) (?:${ORDINAL}))* `
  + String.raw`${PART}(?! ?\d| (?:${ORDINAL})\b)|\d{1,2} ?[°º]? ?${PART}(?! ?\d)|(?:lett\b\.?|letter[ae]) ?[a-z]\b\)?(?:(?: ?,| ed?) ?[a-z]\))*|cpv\b\.?|capoverso\b`
  + String.raw`|ss\b\.?|segg?\b\.?))*`;
const ARTICLE = String.raw`(?<![\w.])(?:artt?\b\.? ?|articol[oi] )${NUMBER}${REST}`;
const MONTH = String.raw`(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)`;
const DAY = String.raw`\d{1,2} ?[°º]?(?: ?${MONTH} ?|[/.-]\d{1,2}[/.-])\d{2,4}`;
const KIND = String.raw`(?:d\.? ?lgs\b\.?(?: ?lgt\.?)?|d\.? ?p\.? ?c\.? ?m\b\.?|d\.? ?p\.? ?r\b\.?|r\.? ?d\.? ?l\b\.?|r\.? ?d\b\.?|d\.? ?l\b\.?|d\.? ?m\b\.?`
  + String.raw`|l\b\.?(?: ?cost\b\.?)?|legge(?: cost\b\.?| costituzionale)?|regio decreto(?:[ -]legge)?|decreto(?:[ -]legge| legislativo| ministeriale`
  + String.raw`| del presidente della repubblica| del presidente del consiglio dei ministri))`;
const ACT = String.raw`(?<![\w.])(?:${KIND} ?(?:del(?:l['’]| ) ?)?(?:${DAY},? ?n(?:r|um)?\b[.°]? ?\d{1,5}|(?:n(?:r|um)?\b[.°]? ?)?\d{1,5}(?: ?/ ?\d{2,4}|,? (?:del(?:l['’]`
  + String.raw`| ) ?)?(?:${DAY}|\d{4}))?)(?![\d/])|(?:regolamento|reg\.|direttiva|dir\.) ?(?:\(?(?:ue|cee?)\)? ?)?(?:n\. ?)?\d{1,4}/\d{1,4}(?:/(?:ue`
  + String.raw`|cee?))?(?![\d/])|(?:disp\. ?|disposizioni di )(?:att|prel|trans)[a-z]*\.? (?:del )?(?:cod(?:ice|\.) [a-zà-ù. ]{3,20}?|c\. ?[cp]\.(?: ?[cp]\.)?)`
  + String.raw`|c\. ?c\. ?i\.(?: ?i\.)?|c\. ?d\. ?s\.|c\. ?a\. ?d\.|c\. ?p\. ?[acip]\.|c\. ?[cp]\.|cc|cp|cp[acip]|cci|ccii|cad|cds|cost\b\.?|costituzione|preleggi`
  + String.raw`|l\. ?f(?:all)?\.|tu[a-z]{1,3}|tfue|gdpr|cedu|cdfue|ccnl|pidcp|n\. ?t\. ?a\.|(?:statuto|st\.|stat\.) (?:dei )?lav(?:oratori|\.)|(?:t\. ?u\.`
  + String.raw`|testo unico|cod\.|codice|legge|l\.(?= [a-zà-ù]{3})|convenzione|conv\. (?:edu|eur)|carta|contratto|ordinamento|regolamento`
  + String.raw`|statuto)(?:(?! nonché )(?! (?:e|ed|o|artt?|articol[oi]|ex|in relazione|in combinato|come|anche|(?:introdott|modificat|sostituit|aggiunt|inserit`
  + String.raw`|approvat)[oaie]|di cui|conv|recante)\b)[ ][a-zà-ù'’.]+){0,8})(?![a-zà-ù\d])`;
const OF = String.raw` ?,? ?(?:(?:del(?:la|lo|l['’])?|dei|di cui al(?:la|l['’])?) ?)?(?:(?:citat|predett|medesim|stess|suddett|richiamat|menzionat|nuov)[oa] |vigente )?`;
const A_WORD = String.raw`(?!(?:legge|contratto|regolamento|convenzione|statuto|ordinamento|carta)\b(?! ?(?:\d|n\b|del \d|cost|dei lav|\(?(?:ue|cee?)\b)))`;
const WHOLE = new RegExp(String.raw`${ARTICLE}${OF}${ACT}|${A_WORD}${ACT} ?,? ?${ARTICLE}`, 'gi');
const BARE_FIRST = new RegExp(String.raw`\s*(?:ex )?${NUMBER}${REST}${OF}${ACT}`, 'iy');
const JOIN = String.raw`(?: ?,)? (?:ed?|nonché) (?:(?:dell|all|l)['’] ?|(?:il|lo|la|i|gli|le|del|dello|della|dei|degli|delle|al|allo|alla|ai|agli|alle) )?`;
const JOINED = new RegExp(String.raw`^${REST}${JOIN}$`, 'i');
const BARE_NEXT = new RegExp(String.raw`${JOIN}${NUMBER}${REST}${OF}${ACT}`, 'iy');
const CONVERTED = new RegExp(String.raw`[ ,(]*conv(?:\.|ertit[oa])[a-zà-ù ,.'’]{0,60}?${ACT}\)?`, 'iy');
const ANY_ACT = new RegExp(String.raw`${ACT}`, 'gi');
const DL_SPACED = new RegExp(String.raw`(?<![\w.])(?<!r\. )d\. l\.? ?(?=n|\d)`, 'gi');
const A_LETTER = new RegExp(String.raw`\blet(?:t|tera|tere)?\b[\sa-z,.]{0,20}$`, 'i');
const A_PART = new RegExp(String.raw`\b(?:let|lit|punt|sub|alinea|comm|co\.|par|n\.)(?!.*\bdel $)`, 'i');

/** `pattern`, sticky, at `at`: where its match ends, or -1. */
function endAt(pattern: RegExp, words: string, at: number): number {
  pattern.lastIndex = at;
  return pattern.exec(words) ? pattern.lastIndex : -1;
}

/** The first match of `pattern`, global, from `at`. */
function from(pattern: RegExp, words: string, at: number): { said: string; start: number; end: number } | null {
  pattern.lastIndex = at;
  const found = pattern.exec(words);
  return found && { said: found[0].toLowerCase(), start: found.index, end: pattern.lastIndex };
}

/** The first whole citation of the words is joined to another by «e» or «nonché». */
export function twoCitations(typed: string): boolean {
  if (typed.length > MAX_CHARS) return false;
  const words = typed.trim().split(/\s+/).join(' ');
  const whole = from(WHOLE, words, 0);
  const bare = endAt(BARE_FIRST, words, 0);
  const end = bare >= 0 && whole?.start !== 0 ? bare : whole?.end;
  if (end === undefined) return false;
  if (endAt(BARE_NEXT, words, end) >= 0) return true;
  const after = from(WHOLE, words, end);
  return after !== null && JOINED.test(words.slice(end, after.start));
}

/**
 * «art. 83 D. L. n. 18/2020» with the «d.l.» the parser knows: from its «L.» it read the legge n. 18. Only where it is
 * the one act of the words: beside another the parser would mix the two. Its conversion («conv. in l. 27/2020») is left
 * out, or it would take the number of that law.
 */
export function decreeLaw(words: string): string {
  const spaced = from(DL_SPACED, words, 0);
  if (!spaced || words.length > MAX_CHARS || A_LETTER.test(words.slice(0, spaced.start))) return words;
  if (words[spaced.start] === 'd' && A_PART.test(words.slice(0, spaced.start))) return words;
  const joined = words.replace(DL_SPACED, 'd.l. ');
  const act = from(ANY_ACT, joined, 0);
  if (!act?.said.startsWith('d.l.')) return words;
  const end = Math.max(act.end, endAt(CONVERTED, joined, act.end));
  return from(ANY_ACT, joined, end) ? words : joined.slice(0, act.end) + joined.slice(end);
}
