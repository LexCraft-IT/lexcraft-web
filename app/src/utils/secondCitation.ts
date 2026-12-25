/**
 * Words that hold two whole citations, each with its article and its act (25 December 2026).
 *
 * «art. 7 l. 241/1990 e art. 2043 c.c.» opened art. 7 of the codice civile: two citations read as one name an article
 * nobody wrote. This module only refuses: it says that a second whole citation is there, and the search asks for one.
 * It never reads one, and words it does not recognise are left to the parser as they are.
 *
 * The one citation that is no second one is that of the act that amends or converts the first («art. 337-ter c.c.
 * aggiunto dall'art. 55 d.lgs. 154/2013»): it is taken out, and the parser reads the act written before.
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
  + String.raw`|statuto)(?:(?! nonché )(?! (?:e|ed|o|artt?|articol[oi]|ex|in relazione|in combinato|come|anche|introdott|modificat|sostituit|aggiunt|inserit|conv`
  + String.raw`|recante)\b)[ ][a-zà-ù'’.]+){0,8})(?![a-zà-ù\d])`;
const OF = String.raw` ?,? ?(?:(?:del(?:la|lo|l['’])?|dei|di cui al(?:la|l['’])?) ?)?(?:(?:citat|predett|medesim|stess|suddett|richiamat|menzionat|nuov)[oa] |vigente )?`;
const WHOLE = new RegExp(String.raw`${ARTICLE}${OF}${ACT}|${ACT} ?,? ?${ARTICLE}`, 'gi');
const ITS_ACT = new RegExp(String.raw`${OF}${ACT}`, 'iy');
const BARE_FIRST = new RegExp(String.raw`\s*(?:ex )?${NUMBER}${REST}${OF}${ACT}`, 'iy');
const JOIN = String.raw`(?: ?[,;] ?(?:(?:ed?|o|nonché) )?| (?:ed?|o|nonché) )(?:(?:dell|all|l)['’] ?|(?:il|lo|la|i|gli|le|del|dello|della|dei|degli|delle|al|allo|alla|ai`
  + String.raw`|agli|alle) )?`;
const JOINED = new RegExp(String.raw`^${REST}${JOIN}$`, 'i');
const NO_ARTICLE = String.raw`(?!(?:19\d|20[0-2])\d\b|\d{1,2}(?: ?(?:,|e) ?\d{1,2})* ?[°º]? ?comm[ai]\b(?! ?\d| (?:${ORDINAL})\b))`;
const BARE_NEXT = new RegExp(String.raw`${JOIN}${NO_ARTICLE}${NUMBER}${REST}${OF}${ACT}`, 'iy');
const AMENDS = new RegExp(String.raw`(?<![ ,(-])[ ,(-]*(?:(?:e|come|così|da ultimo|poi|quale|nel testo)[ ,]+)*(?:modificat|sostituit|introdott|aggiunt|inserit|novellat|integrat`
  + String.raw`|riformulat)[oaie](?: ed? [a-z]{5,12}[oaie])?,?(?: (?:da ultimo|successivamente|poi),?)?(?: ad opera)? d[ae](?:l|lla|llo|ll['’]|i|gli)? ?$`
  + String.raw`|(?<![ ,(-])[ ,(-]*(?:come |poi |quale |nel testo )*conv(?:\.|ertit[oa])(?:[ ,]*(?:con|in legge|mod\.|modif\.|modificazion[ei]`
  + String.raw`|modifiche))*[ ,]*(?:d[ae](?:l|lla|ll['’])?|in|nella) ?$|[ ,(]*mod(?:if)?\. ?(?:d[ae](?:l|lla|ll['’]) ?)?$`, 'i');
const AND_BY = new RegExp(String.raw`^ ?,? ?(?:e|ed|nonché)(?: poi)? d[ae](?:l|lla|llo|ll['’])? ?$`, 'i');
const AND_CONVERTED = new RegExp(String.raw`(?:[ ,(]*conv(?:\.|ertit[oa])[a-zà-ù ,.'’]{0,60}?|,? e (?:poi |successivamente |da ultimo )?(?:(?:modificat|sostituit)[oa] )?d[ae](?:l|lla`
  + String.raw`|ll['’]) ?)${ACT}`, 'iy');

/** `pattern`, sticky, at `at`: where its match ends, or -1. */
function endAt(pattern: RegExp, words: string, at: number): number {
  pattern.lastIndex = at;
  return pattern.exec(words) ? pattern.lastIndex : -1;
}

function wholeFrom(words: string, at: number): { start: number; end: number } | null {
  WHOLE.lastIndex = at;
  const found = WHOLE.exec(words);
  return found && { start: found.index, end: found.index + found[0].length };
}

const DL_SPACED = /(?<![\w.])(?<!r\. |lett\. |lett |lettera )d\. l\.? ?(?=n|\d)/gi;
const ANY_ACT = new RegExp(ACT, 'gi');

function actFrom(words: string, at: number): { said: string; end: number } | null {
  ANY_ACT.lastIndex = at;
  const found = ANY_ACT.exec(words);
  return found && { said: found[0].toLowerCase(), end: ANY_ACT.lastIndex };
}

/**
 * «art. 83 D. L. n. 18/2020» with the «d.l.» the parser knows: from its «L.» it read the legge n. 18. Only where it is
 * the one act of the words: beside another the parser would mix the two. Its conversion («conv. in l. 27/2020») is left
 * out, or it would take the number of that law.
 */
export function decreeLaw(words: string): string {
  const joined = words.replace(DL_SPACED, 'd.l. ');
  if (joined === words || words.length > MAX_CHARS) return words;
  const act = actFrom(joined, 0);
  if (!act?.said.startsWith('d.l.')) return words;
  const end = Math.max(act.end, endAt(AND_CONVERTED, joined, act.end));
  return actFrom(joined, end) ? words : joined.slice(0, act.end) + joined.slice(end);
}

/** «art. 122 codice del consumo, d.lgs. 206/2005, art. 122»: after a comma alone, the same article of the act again. */
function repeated(first: string, second: string, between: string): boolean {
  const article = new RegExp(`art\\D*(\\d+${SUFFIX}?)`, 'i');
  const number = article.exec(first)?.[1].toLowerCase();
  return between.trim().endsWith(',') && number !== undefined && number === article.exec(second)?.[1].toLowerCase();
}

/**
 * The words, without the citation of the act that amends the one they name; null when they hold a second citation, and as
 * typed wherever the words between the two are not known.
 */
export function oneCitation(typed: string): string | null {
  if (typed.length > MAX_CHARS) return typed;
  const words = typed.trim().split(/\s+/).join(' ');
  const whole = wholeFrom(words, 0);
  const bare = endAt(BARE_FIRST, words, 0);
  if (!whole && bare < 0) return typed;
  const start = bare >= 0 && (!whole || whole.start > 0) ? 0 : whole!.start;
  let end = start === 0 && bare >= 0 ? bare : whole!.end;
  const first = words.slice(start, end);
  let takenFrom = -1;
  for (;;) {
    if (endAt(BARE_NEXT, words, end) >= 0) return null;
    const after = wholeFrom(words, end);
    if (!after) break;
    const between = words.slice(end, after.start);
    const second = words.slice(after.start, after.end);
    if (JOINED.test(between)) return repeated(first, second, between) ? typed : null;
    const led = AMENDS.exec(between)?.index ?? (takenFrom >= 0 && AND_BY.test(between) ? 0 : -1);
    if (led < 0) return typed;
    const itsAct = endAt(ITS_ACT, words, after.end);
    // «modificato dal d.lgs. 149/2022, art. 366 c.p.c.»; «dall'art. 1 l. 92/2012, legge Fornero» is one act, two names.
    // After a comma it may be the same act by its name («dalla l. 220/2012, art. 9, legge sul condominio»).
    if (itsAct >= 0 && !/^art/i.test(second)) return words.slice(after.end, itsAct).includes(',') ? typed : null;
    const until = Math.max(after.end, itsAct);
    if (takenFrom < 0) takenFrom = end + led;
    end = Math.max(until, endAt(AND_CONVERTED, words, until));
  }
  if (takenFrom < 0) return typed;
  // One more act is left, and the parser would mix it with the first.
  if (actFrom(words.slice(end), 0)) return typed;
  const taken = words.slice(takenFrom, end);
  const rest = taken.split('(').length > taken.split(')').length ? words.slice(end).replace(')', '') : words.slice(end);
  return `${words.slice(0, takenFrom)} ${rest.trim()}`.trim();
}
