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
const REST = String.raw`(?:(?: ?,(?: e)?| ed?| a| ?-) ?${NUMBER}(?! ?[°º]| ?(?:comma|co\.|co\b(?!\.)|cpv|capoverso)(?! ?\d))|(?: ?,| ed?)? ?(?:(?:comm[ai]|co\b\.?`
  + String.raw`|c\.(?= ?\d)|nn?\b\.?|numer[oi]|parr?\b\.?|paragraf[oi]|§) ?\d{1,4}${SUFFIX}?[°º)]?(?![\d/])|(?:comma|co\.) (?:${ORDINAL})\b|(?:${ORDINAL})(?:(?: ?,`
  + String.raw`| e) (?:${ORDINAL}))* ${PART}(?! ?\d| (?:${ORDINAL})\b)|\d{1,2}(?: ?[°º])? ?${PART}(?! ?\d)|(?:lett\b\.?|letter[ae]) ?[a-z]\b\)?(?:(?: ?,`
  + String.raw`| ed?) ?[a-z]\))*|cpv\b\.?|capoverso\b|ss\b\.?|segg?\b\.?))*`;
const ARTICLE = String.raw`(?<![\w.])(?:artt?\b\.? ?|articol[oi] )${NUMBER}${REST}`;
const MONTH = String.raw`(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)`;
const DAY = String.raw`\d{1,2} ?[°º]?(?: ?${MONTH} ?|[/.-]\d{1,2}[/.-])\d{2,4}`;
const KIND = String.raw`(?:d\.? ?lgs\b\.?(?: ?lgt\.?)?|d\.? ?p\.? ?c\.? ?m\b\.?|d\.? ?p\.? ?r\b\.?|r\.? ?d\.? ?l\b\.?|r\.? ?d\b\.?|d\.? ?l\b\.?|d\.? ?m\b\.?`
  + String.raw`|l\b\.?(?: ?cost\b\.?)?|legge(?: cost\b\.?| costituzionale)?|regio decreto(?:[ -]legge)?|decreto(?:[ -]legge| legislativo| ministeriale`
  + String.raw`| del presidente della repubblica| del presidente del consiglio dei ministri))`;
const NAMED = String.raw`(?:codice|cod\.) (?:civile|civ\.|penale|pen\.|(?:di )?(?:procedura|proc\.) (?:civile|civ\.|penale|pen\.)|(?:della )?strada|(?:del )?consumo|cons\.`
  + String.raw`|(?:della )?privacy|(?:degli )?appalti|(?:dei )?contratti pubblici|(?:dell['’])?ambiente|(?:della )?crisi(?: d['’]impresa)?(?: e dell['’]insolvenza)?`
  + String.raw`|(?:del )?processo (?:amministrativo|tributario)|(?:della )?navigazione|(?:del )?terzo settore|(?:del )?turismo|antimafia`
  + String.raw`|(?:delle )?assicurazioni(?: private)?|(?:dei )?beni culturali(?: e del paesaggio)?|(?:della )?proprietà industriale|dell['’]amministrazione digitale`
  + String.raw`|(?:deontologico|deont\.) forense)|vecchio codice (?:(?:degli )?appalti|(?:dei )?contratti pubblici)|(?:legge|l\.) (?:fallimentare|pinto)`
  + String.raw`|(?:ordinamento|ord\.) (?:penitenziario|penit\.|pen\.)|statuto (?:dei diritti )?del contribuente|convenzione europea dei diritti dell['’]uomo`
  + String.raw`|(?:convenzione|conv\.) edu|carta di nizza|carta dei diritti fondamentali(?: dell['’]unione europea)?|(?:testo unico|t\. ?u\.) (?:bancario`
  + String.raw`|(?:dell['’])?edilizia|(?:sull['’])?immigrazione|(?:sugli )?stupefacenti|(?:degli )?enti locali|(?:della )?finanza)`;
const ACT = String.raw`(?<![\w.])(?:${KIND} ?(?:del(?:l['’]| ) ?)?(?:${DAY},? ?n(?:r|um)?\b[.°]? ?\d{1,5}|(?:n(?:r|um)?\b[.°]? ?)?\d{1,5}(?: ?/ ?\d{2,4}|,? (?:del(?:l['’]`
  + String.raw`| ) ?)?(?:${DAY}|\d{4}))?)(?![\d/])|(?:regolamento|reg\.|direttiva|dir\.) ?(?:\(?(?:ue|cee?)\)? ?)?(?:n\. ?)?\d{1,4}/\d{1,4}(?:/(?:ue`
  + String.raw`|cee?))?(?![\d/])|(?:disp\. ?|disposizioni di )(?:att|prel|trans)[a-z]*\.? (?:del )?(?:cod(?:ice|\.) [a-zà-ù. ]{3,20}?|c\. ?[cp]\.(?: ?[cp]\.)?)`
  + String.raw`|c\. ?c\. ?i\.(?: ?i\.)?|c\. ?d\. ?s\.|c\. ?a\. ?d\.|c\. ?p\. ?[acip]\.|c\. ?[cp]\.|cc|cp|cp[acip]|cci|ccii|cad|cds|cost\b\.?|costituzione|preleggi`
  + String.raw`|l\. ?f(?:all)?\.|tu(?:b|e|el|f|ir|lps|r|s|sl|sp|ssl)|tfue|gdpr|cedu|cdfue|pidcp|n\. ?t\. ?a\.|(?:statuto|st\.|stat\.) (?:dei )?lav(?:oratori|\.)|`
  + String.raw`${NAMED})(?![a-zà-ù\d])`;
const OF = String.raw` ?,? ?(?:(?:del(?:la|lo|l['’])?|dei|di cui al(?:la|l['’])?) ?)?(?:(?:citat|predett|medesim|stess|suddett|richiamat|menzionat|nuov)[oa] |vigente )?`;
const WHOLE = new RegExp(String.raw`${ARTICLE}${OF}${ACT}|${ACT} ?,? ?${ARTICLE}`, 'gi');
const BARE_FIRST = new RegExp(String.raw`\s*(?:ex )?${NUMBER}${REST}${OF}${ACT}`, 'iy');
const THE = String.raw`(?:(?:dell|all|l)['’] ?|(?:il|lo|la|i|gli|le|del|dello|della|dei|degli|delle|al|allo|alla|ai|agli|alle) )?`;
const JOIN = String.raw`(?: ?,)? (?:ed?|nonché) ${THE}`;
const JOINED = new RegExp(String.raw`^${REST}${JOIN}$`, 'i');
const LISTED = new RegExp(String.raw`^${REST} ?[,;] ?${THE}$`, 'i');
const LISTED_BARE = new RegExp(String.raw` ?[,;] ?(?:ex )?(?:(?!(?:19|20)\d\d )${NUMBER}(?:(?: ?,| e) ${NUMBER}){0,6} (?:del(?:la|l['’])? ?)?${ACT}|${NUMBER} (?:del(?:la)? )?(?:c\. ?(?:c\.`
  + String.raw`|p\.(?: ?[cp]\.)?)(?! ?[ai]\b)|cc|cp|cp[cp]|cost\b\.?|costituzione|codice (?:civile|penale|di procedura (?:civile|penale)))(?![a-zà-ù\d]))`, 'iy');
const BARE_NEXT = new RegExp(String.raw`${JOIN}${NUMBER}${REST}${OF}${ACT}`, 'iy');
const NEVER_BY_NUMBER = new RegExp(String.raw`cod(?:ice|\.) (?:civ|pen|(?:di )?proc)|c\.? ?[cp]\b(?!\.? ?[ai]\b)|cp[cp]\b|cost`, 'i');
const BY_NUMBER = new RegExp(String.raw`(?<![\w.])(?:${KIND}|(?:regolamento|reg\.|direttiva|dir\.) ?(?:\(?(?:ue|cee?)\)?)?) ?(?:del(?:l['’]| ) ?)?(?:n\b|\d)`, 'i');
const AN_ARTICLE = new RegExp(String.raw`\s*(?:ex )?(?:art|\d|reg|dir)`, 'iy');
const CONVERTED = new RegExp(String.raw`[ ,(]*conv(?:\.|ertit[oa])[a-zà-ù ,.'’]{0,60}?${ACT}\)?`, 'iy');
const STILL_IT = new RegExp(String.raw`,? e (?:s\. ?m\. ?i\.|ss\. ?mm\. ?(?:e )?ii\.|succ(?:\.|essive) mod(?:\.|if\.|ifiche|ificazioni)(?: e(?:d)? int(?:\.|egr\.|egrazioni))?)| ?\(${ACT}\)`, 'iy');
const ANY_ACT = new RegExp(String.raw`${ACT}|(?<![\w.])(?:t\. ?u\.|testo unico|cod\.|codice|legge|l\.(?= [a-zà-ù]{3})|convenzione|conv\. (?:edu|eur)|carta|contratto|ordinamento`
  + String.raw`|regolamento|statuto)(?![a-zà-ù\d])`, 'gi');
const DL_SPACED = new RegExp(String.raw`(?<![\w.])(?<!r\. )d\. l\.? ?(?=n|\d)`, 'gi');
const A_LETTER = new RegExp(String.raw`\blet(?:t|tera|tere)?\b[\sa-z,.]{0,20}$`, 'i');
const BEFORE_SMALL = new RegExp(String.raw`(?:^|\b(?:del|nel|dal|sul|il) |(?:^|(?<![\w.])(?:artt?\b\.? ?|articol[oi] ))${NUMBER}(?:(?: ?,| e) ${NUMBER})* ?,? ?)$`, 'i');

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

const ITS_LAW = / ?, ?(?:l\.|legge) ?(?:del |\d|n)/iy;
const DLGS_FIRST = new RegExp(String.raw`${ARTICLE}${OF}(?:d\.? ?lgs|decreto legislativo)`, 'iy');
const A_DECREE = / ?, ?(?:d\.? ?lgs\b|d\.? ?l\b|decreto[ -]leg)/iy;
const BY_ITS_NUMBER = new RegExp(String.raw` ?, ?${KIND} ?(?:del |\d|n)`, 'iy');
const A_CODE = new RegExp(String.raw`${ARTICLE}${OF}cod`, 'iy');
/** An act as people write it, for the readers that look for another one. */
export const ACT_SOURCE = ACT;
const FIRST_NUMBER = new RegExp(String.raw`(?:^[ ,;]*(?:ex )?|(?:artt?\b\.? ?|articol[oi] ))(${NUMBER})`, 'i');
const LED_BY = new RegExp(String.raw`^[ ,;]*(?:(?:ed?|nonché) )?${THE}`, 'i');
const AN_ARTICLE_S = new RegExp(String.raw`${ARTICLE}|^[ ,;]*(?:ex )?${NUMBER}${REST}`, 'i');
const ITS_NUMBER: Record<string, string> = {
  tub: '385/93', tuf: '58/98', tuel: '267/00', tuir: '917/86', tusl: '81/08', cds: '285/92', gdpr: '679/16',
  stlav: '300/70', cad: '82/05', cpa: '104/10', cci: '14/19', ccii: '14/19', leggepinto: '89/01', lpinto: '89/01',
  leggefallimentare: '267/42', lfall: '267/42', lf: '267/42',
  cstrada: '285/92', ccrisi: '14/19', ccrisidimpresa: '14/19', ccrisidimpresaeinsolvenza: '14/19', cprocessoamministrativo: '104/10', cconsumo: '206/05',
  ccons: '206/05', cprivacy: '196/03', tuedilizia: '380/01', testounicoedilizia: '380/01', tubancario: '385/93', testounicobancario: '385/93',
};
const INITIALS: [RegExp, string][] = [[/codice|cod\./g, 'c'], [/civile|civ\./g, 'c'], [/penale|pen\./g, 'p'], [/(?:di )?(?:procedura|proc\.)/g, 'p'],
  [/costituzione/g, 'cost'], [/(?:statuto|stat\.|st\.) (?:dei )?lav(?:oratori|\.)/g, 'stlav'], [/^[^a-zà-ù\d]*del(?:la|lo|l['’])? /g, '']];

/** The act of a whole citation: its letters, the four codes by their initials, and its numbers, a year by its last two. */
function actSaid(citation: string): { name: string; numbers: string[] } {
  const act = INITIALS.reduce((said, [words, letters]) => said.replace(words, letters), citation.toLowerCase().replace(LED_BY, '').replace(AN_ARTICLE_S, ' '));
  const name = act.replace(/\bdel(?:la|lo|l['’])? ?|\b(?:di|dei|degli|sull['’]|dell['’]) ?/g, '').replace(/[^a-zà-ù]/g, '');
  const numbers = act.match(/\d+/g) ?? (Object.hasOwn(ITS_NUMBER, name) ? ITS_NUMBER[name].split('/') : []);
  return { name, numbers: numbers.map((n) => (n.length === 4 ? n.slice(-2) : n)) };
}

/**
 * Two citations a comma divides that may be of one act: the same act, or the same article, as where the act is written by
 * its name and by its number («art. 122 codice del consumo, d.lgs. 206/2005, art. 122»).
 */
function oneAct(first: string, second: string): boolean {
  const a = actSaid(first);
  const b = actSaid(second);
  const left = [...b.numbers];
  const shared = a.numbers.filter((n) => left.includes(n) && left.splice(left.indexOf(n), 1)).length;
  const same = a.numbers.length && b.numbers.length
    ? shared > 1 && shared === Math.min(a.numbers.length, b.numbers.length)
    : a.name === b.name && a.numbers.length === b.numbers.length;
  if (same || second.slice(0, 2).includes(';')) return same;
  // «art. 10 d.l. 76/2020, l. 120/2020, art. 1», «art. 33 codice del consumo, d.lgs. 206/2005, art. 34»: the act written first
  // only in the second is the law that converts or amends the first, or the code's own number; the first is the one read.
  if (first.search(AN_ARTICLE) === 0) {
    const both = (one: RegExp, other: RegExp) => endAt(one, first, 0) >= 0 && endAt(other, second, 0) >= 0;
    if (both(A_CODE, BY_ITS_NUMBER) || both(DLGS_FIRST, A_DECREE) || (BY_NUMBER.test(first) && endAt(ITS_LAW, second, 0) >= 0)) return true;
  }
  const [one, other] = [first, second].map((said) => FIRST_NUMBER.exec(said)?.[1].toLowerCase().replace(/[ -]/g, ''));
  return one !== undefined && one === other;
}

/** A whole citation of the words is joined to another by «e» or «nonché», or by a comma or a semicolon if of another act. */
export function twoCitations(typed: string): boolean {
  if (typed.length > MAX_CHARS) return false;
  const words = typed.trim().split(/\s+/).join(' ');
  const whole = from(WHOLE, words, 0);
  const bare = endAt(BARE_FIRST, words, 0);
  let start = bare >= 0 && whole?.start !== 0 ? 0 : whole?.start;
  let end = bare >= 0 && whole?.start !== 0 ? bare : whole?.end;
  if (start === undefined || end === undefined) return false;
  // A name first and a number after may be one act: «TUB art. 117 e art. 119 d.lgs. 385/1993».
  const named = [AN_ARTICLE, NEVER_BY_NUMBER, BY_NUMBER].every((pattern) => words.slice(start).search(pattern) !== 0);
  for (let first = true; ; first = false) {
    let at: number = end;
    for (let more = at; more >= 0; more = Math.max(endAt(CONVERTED, words, at), endAt(STILL_IT, words, at))) at = more;
    const next = endAt(BARE_NEXT, words, at);
    const after = next < 0 ? from(WHOLE, words, at) : null;
    const between = after && words.slice(at, after.start);
    const joined = next >= 0 || (between !== null && JOINED.test(between));
    const bareListed = joined ? -1 : endAt(LISTED_BARE, words, at);
    if (!joined && bareListed < 0 && !(between !== null && LISTED.test(between))) return false;
    const secondStart: number = next >= 0 || bareListed >= 0 || !after ? at : after.start;
    const secondEnd: number = next >= 0 ? next : bareListed >= 0 || !after ? bareListed : after.end;
    if (named && BY_NUMBER.test(words.slice(secondStart, secondEnd))) return false;
    // «e» between the first two, with nothing after the first act.
    if ((joined && first && at === end) || !oneAct(words.slice(start, end), words.slice(at, secondEnd))) return true;
    start = secondStart;
    end = secondEnd;
  }
}

/**
 * «art. 83 D. L. n. 18/2020» with the «d.l.» the parser knows: from its «L.» it read the legge n. 18. Only where it is
 * the one act of the words: beside another the parser would mix the two. Its conversion («conv. in l. 27/2020») is left
 * out, or it would take the number of that law.
 */
export function decreeLaw(words: string): string {
  const spaced = from(DL_SPACED, words, 0);
  if (!spaced || words.length > MAX_CHARS || A_LETTER.test(words.slice(0, spaced.start))) return words;
  if (words[spaced.start] === 'd' && !BEFORE_SMALL.test(words.slice(0, spaced.start))) return words;
  const joined = words.replace(DL_SPACED, 'd.l. ');
  const act = from(ANY_ACT, joined, 0);
  if (!act?.said.startsWith('d.l.')) return words;
  const end = Math.max(act.end, endAt(CONVERTED, joined, act.end));
  return from(ANY_ACT, joined, end) ? words : joined.slice(0, act.end) + joined.slice(end);
}
