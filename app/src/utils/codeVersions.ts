/**
 * A code's name with the number or the year of an act it meant before (28 December 2026).
 *
 * «art. 80 vecchio codice dei contratti pubblici (d.lgs. 50/2016)» opened the code in force: a code's address does not use
 * the number typed beside its name. `formerCode` writes the act in the place of the name, and the parser reads that act.
 * A year in which no version was made («codice appalti del 2019») leaves the old code's name, and the server asks (G-880).
 *
 * Only names that have meant several acts, and only where no other act comes first: in «art. 1 l. 11/2016 (delega codice
 * appalti 2016)» the code is only spoken of. A twin of the API's `tools/code_versions.py`: keep the two in step.
 */
import { ACT_SOURCE } from './secondCitation';

const MAX_CHARS = 500;
const OLD_NAME = 'vecchio codice appalti';
interface Version { kind: string; number: string; year: string; last?: number }
const CONTRACTS = String.raw`(?:codice|cod\.) (?:dei |degli )?(?:contratti pubblici(?: (?:relativi a|di) lavori, servizi e forniture)?|contratti|appalti pubblici|appalti)`;
/**
 * A name and its former acts: past the last article the words speak of the code in force («art. 226 codice dei contratti
 * pubblici, d.lgs. 50/2016 abrogato»). Not «C.d.S.», which is the Consiglio di Stato too.
 */
const CODES: { name: string; versions: Version[]; asks?: boolean }[] = [
  { name: CONTRACTS, asks: true, versions: [{ kind: 'd.lgs.', number: '50', year: '2016', last: 220 }, { kind: 'd.lgs.', number: '163', year: '2006', last: 257 }] },
  { name: 'codice (?:della )?privacy|codice in materia di protezione dei dati personali', versions: [{ kind: 'l.', number: '675', year: '1996', last: 45 }] },
  { name: 'codice (?:della )?strada', versions: [{ kind: 'd.p.r.', number: '393', year: '1959' }] },
];
/** The acts that amended one of the former codes of contracts and no other: they say which it is. */
const AMENDING: Record<string, string> = { '56/2017': '50/2016', '152/2008': '163/2006' };
const LED = '(?:(?<led>vecchio|previgente|precedente|nuovo|attuale|vigente) )?';
const DASH = '(?: ?,| [-–—])?';
const TIE = String.raw`[»”"]?(?: (?:previgente|abrogato|allora vigente|vigente ratione temporis))?${DASH} ?(?<open>[(\[] ?)?`
  + '(?:(?<ex>ex )|di cui al |(?:approv|adott|eman)ato con (?:il )?|abrogato |previgente )?';
const KIND = String.raw`(?:(?<kind>d\.? ?lgs\b\.?|decreto legislativo|d\.? ?p\.? ?r\b\.?|decreto del presidente della repubblica|l\.|legge) ?)?(?:del(?:l['’])? ?)?(?:anno )?`;
const DAY = String.raw`\d{1,2}(?: (?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre) |[/.-]\d{1,2}[/.-])`;
const N = String.raw`n(?:r|um)?\b\.? ?`;
const ACT = String.raw`${KIND}(?:${DAY}(?<y1>\d{4}),? ${N}(?<n1>\d{1,3})|(?:${N})?(?<n2>\d{1,3}) ?/ ?(?<y2>\d{4}|\d{2})|(?:${N})?(?<n3>\d{1,3}),? del (?:${DAY})?(?<y3>\d{4})`
  + String.raw`|${N}(?<n4>\d{1,3})(?! ?/| del |,? \d)|(?:${DAY})?(?<y4>\d{4})(?!,? n\b))(?![\d/]|[-.]\d)`;
const QUOTE = '[«“"]?';
const AFTER = CODES.map(({ name }) => new RegExp(String.raw`(?<![\w.])${QUOTE}${LED}${QUOTE}(?:${name})${TIE}${ACT}`, 'i'));
/** «codice dei contratti pubblici, art. 80, comma 5, d.lgs. 50/2016»: only the article's own clause between the two. */
const FAR = CODES.map(({ name }) => new RegExp(
  String.raw`(?<![\w.])${QUOTE}${LED}${QUOTE}(?:${name})[»”"]?(?<between>(?:,? (?:art(?:t?\.|icol[oi])|comm[ai]|co\.|lett(?:\.|era)|n\.|par\.) ?[a-z0-9-]{1,12}\)?){1,4})`
  + String.raw`,? ?(?<open>[(\[] ?)?(?<ex>ex )?(?:del )?${ACT}`, 'i'));
/** «d.lgs. 50/2016 (codice dei contratti pubblici)», «d.lgs. 50/2016, art. 80, codice dei contratti pubblici». */
const BEFORE = CODES.map(({ name }) => new RegExp(
  String.raw`(?<![\w.])(?<ex>ex )?${ACT}(?<between>(?:,? art(?:t?\.|icol[oi])? ?\d[a-zà-ùºª0-9_ .,°-]{0,40}?)?)${DASH} ?(?:[(\[] ?)?`
  + String.raw`(?:c\. ?d\. ?|cosiddetto |recante (?:il )?|del |il )?${QUOTE}${LED}${QUOTE}(?:${name})(?![\w.])[»”"]?[)\]]?`, 'i'));
/** «art. 80 d.lgs. 50/2016, ora art. 94 codice dei contratti pubblici»: the article of today is left out. */
const NOW = new RegExp(String.raw`(?<![\w.])${ACT}(?<now>[ ,;(]{1,3}(?:ora|oggi) (?:l['’])?art(?:t?\.|icol[oi]) ?\d[a-zà-ùºª0-9_ .,°-]{0,40}?`
  + String.raw`(?:nuovo |vigente |attuale )?(?:${CONTRACTS})\)?)`, 'i');
/** «codice appalti, come modificato dal d.lgs. 56/2017»: the amending act is not the code. */
const AMENDED = new RegExp(String.raw`(?<![\w.])${LED}(?<name>${CONTRACTS})(?: ?,)? ?\(?(?:così )?(?:come )?(?:modificat|integrat|corrett)o(?: ed? integrato)? `
  + String.raw`(?:dal(?:la |l['’]| )|con (?:il |la |l['’])?) ?${ACT}\)?`, 'i');
const NEW = ['nuovo', 'attuale', 'vigente'];
const ARTICLE = /(?:^|(?<![\w.])(?:artt?\b\.? ?|articol[oi] ))(\d{1,4})/i;
const ANOTHER_ACT = new RegExp(ACT_SOURCE, 'i');
const KINDS: Record<string, string> = { decretolegislativo: 'dlgs', decretodelpresidentedellarepubblica: 'dpr', legge: 'l' };

interface Typed { kind: string; number: string; year: string }

function typedIn(said: Record<string, string | undefined>): Typed {
  const letters = (said.kind ?? '').toLowerCase().replace(/[. ]/g, '');
  const year = said.y1 ?? said.y2 ?? said.y3 ?? said.y4 ?? '';
  return {
    kind: KINDS[letters] ?? letters,
    number: said.n1 ?? said.n2 ?? said.n3 ?? said.n4 ?? '',
    year: year.length === 2 ? `${Number(year) < 50 ? '20' : '19'}${year}` : year,
  };
}

/** The former act that has the number and the year typed, as the parser reads it; or nothing. */
function versionOf(versions: Version[], { kind, number, year }: Typed, article: number): string | undefined {
  const its = versions.find((v) => ['', v.kind.replace(/\./g, '')].includes(kind) && ['', v.number].includes(number) && ['', v.year].includes(year) && !(v.last && article > v.last));
  return its && `${its.kind} ${its.number}/${its.year}`;
}

/** The first match, unless another act comes before it, or it is «nuovo codice (ex d.lgs. 50/2016)». */
function first(pattern: RegExp, words: string): { said: Record<string, string | undefined>; led: string; typed: Typed; start: number; end: number } | null {
  const found = pattern.exec(words);
  if (!found?.groups || ANOTHER_ACT.test(words.slice(0, found.index))) return null;
  const led = (found.groups.led ?? '').toLowerCase();
  if (found.groups.ex && NEW.includes(led)) return null;
  return { said: found.groups, led, typed: typedIn(found.groups), start: found.index, end: found.index + found[0].length };
}

/** The words with a code's name replaced by the former act its number or year says; any other words as typed. */
export function formerCode(typed: string): string {
  if (typed.length > MAX_CHARS) return typed;
  const words = typed.trim().split(/\s+/).join(' ');
  const article = Number(ARTICLE.exec(words)?.[1] ?? 0);
  const contracts = CODES[0].versions;
  const now = first(NOW, words);
  if (now?.said.now && now.typed.number && now.typed.year && versionOf(contracts, now.typed, 0)) return words.slice(0, now.end - now.said.now.length) + words.slice(now.end);
  const amended = first(AMENDED, words);
  if (amended) {
    const [number, year] = (AMENDING[`${amended.typed.number}/${amended.typed.year}`] ?? 'none/').split('/');
    const act = versionOf(contracts, { kind: '', number, year }, article);
    if (act || amended.led === 'vecchio') return words.slice(0, amended.start) + (act ?? `vecchio ${amended.said.name}`) + words.slice(amended.end);
  }
  for (const [i, { versions, asks }] of CODES.entries()) {
    const after = first(AFTER[i], words);
    if (after) {
      const { number, year } = after.typed;
      const old = asks && !number && year > '2006' && year < '2023' && article <= 220 && !NEW.includes(after.led) ? OLD_NAME : undefined;
      const act = versionOf(versions, after.typed, article) ?? old;
      const tail = words.slice(after.end);
      if (act) return words.slice(0, after.start) + act + (after.said.open ? tail.replace(/^([^)\]]*)[)\]]/, '$1') : tail);
    }
    for (const pattern of [FAR[i], BEFORE[i]]) {
      const found = first(pattern, words);
      const act = found?.typed.number && found.typed.year ? versionOf(versions, found.typed, article) : undefined;
      if (found && act) return words.slice(0, found.start) + act + found.said.between + words.slice(found.end);
    }
  }
  return typed;
}
