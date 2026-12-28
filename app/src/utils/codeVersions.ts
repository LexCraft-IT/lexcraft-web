/**
 * A code's name with the number or the year of an act it meant before (28 December 2026).
 *
 * «art. 80 vecchio codice dei contratti pubblici (d.lgs. 50/2016)» opened the code in force: a code's address does not use
 * the number typed beside its name. `formerCode` writes the act in the place of the name, and the parser reads that act.
 * A year in which no version was made («codice appalti del 2019») leaves the old code's name, and the server asks (G-880).
 *
 * Only names that have meant several acts, and only an act written right beside the name: «come modificato dal d.lgs.
 * 56/2017» speaks of the code. A twin of the API's `tools/code_versions.py`: keep the two in step.
 */
const MAX_CHARS = 500;
const OLD_NAME = 'vecchio codice appalti';
interface Version { kind: string; number: string; year: string; last?: number }
/** A name and its former acts: past the last article the words speak of the code in force («art. 226 codice dei contratti pubblici, d.lgs. 50/2016 abrogato»). Not «C.d.S.», which is the Consiglio di Stato too. */
const CODES: { name: string; versions: Version[]; asks?: boolean }[] = [
  { name: String.raw`(?:codice|cod\.) (?:dei |degli )?(?:contratti pubblici|contratti|appalti pubblici|appalti)`, asks: true,
    versions: [{ kind: 'd.lgs.', number: '50', year: '2016', last: 220 }, { kind: 'd.lgs.', number: '163', year: '2006', last: 257 }] },
  { name: 'codice (?:della )?privacy|codice in materia di protezione dei dati personali', versions: [{ kind: 'l.', number: '675', year: '1996', last: 45 }] },
  { name: 'codice (?:della )?strada', versions: [{ kind: 'd.p.r.', number: '393', year: '1959' }] },
];
const LED = '(?<led>vecchio|previgente|precedente|nuovo|attuale|vigente) ';
const TIE = String.raw`(?: ?,| -| –)? ?(?<open>[(\[] ?)?(?:ex |di cui al |approvato con |abrogato |previgente )?`;
const KIND = String.raw`(?:(?<kind>d\.? ?lgs\b\.?|decreto legislativo|d\.? ?p\.? ?r\b\.?|decreto del presidente della repubblica|l\.|legge) ?)?(?:del(?:l['’]anno)? ?)?`;
const DAY = String.raw`\d{1,2}(?: (?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre) |[/.-]\d{1,2}[/.-])`;
const N = String.raw`n(?:r|um)?\b\.? ?`;
const ACT = String.raw`${KIND}(?:${DAY}(?<y1>\d{4}),? ${N}(?<n1>\d{1,3})|(?:${N})?(?<n2>\d{1,3}) ?/ ?(?<y2>\d{4}|\d{2})|(?:${N})?(?<n3>\d{1,3}),? del (?:${DAY})?(?<y3>\d{4})`
  + String.raw`|${N}(?<n4>\d{1,3})(?! ?/| del |,? \d)|(?:${DAY})?(?<y4>\d{4})(?!,? n\b))(?![\d/]|[-.]\d)`;
const AFTER = CODES.map(({ name }) => new RegExp(String.raw`(?<![\w.])(?:${LED})?(?:${name})${TIE}${ACT}`, 'i'));
/** «d.lgs. 50/2016 (codice dei contratti pubblici)», «d.lgs. 50/2016, art. 80, codice dei contratti pubblici». */
const BEFORE = CODES.map(({ name }) => new RegExp(
  String.raw`(?<![\w.])${ACT}(?<between>(?:,? art(?:t?\.|icol[oi])? ?\d[\w .,°-]{0,40}?)?)(?: ?,| -| –)? ?(?:[(\[] ?)?(?:del )?(?:${LED})?(?:${name})(?![\w.])[)\]]?`, 'i'));
/** «vecchio codice appalti, come modificato dal d.lgs. 56/2017»: the amending act is not the code. */
const AMENDED = new RegExp(String.raw`(?<![\w.])(?<name>vecchio (?:${CODES[0].name}))(?: ?,)? ?\(?(?:così )?(?:come )?(?:modificat|integrat|corrett)o(?: ed? integrato)? `
  + String.raw`(?:dal(?:la |l['’]| )|con (?:il |la |l['’])?) ?${ACT}\)?`, 'i');
const NEW = ['nuovo', 'attuale', 'vigente'];
const ARTICLE = /(?:^|(?<![\w.])(?:artt?\b\.? ?|articol[oi] ))(\d{1,4})/i;
const KINDS: Record<string, string> = { decretolegislativo: 'dlgs', decretodelpresidentedellarepubblica: 'dpr', legge: 'l' };

/** The former act that has the number and the year typed, as the parser reads it; or nothing. */
function versionOf(versions: Version[], said: Record<string, string | undefined>, article: number): { act?: string; number: string; year: string } {
  const letters = (said.kind ?? '').toLowerCase().replace(/[. ]/g, '');
  const kind = KINDS[letters] ?? letters;
  const number = said.n1 ?? said.n2 ?? said.n3 ?? said.n4 ?? '';
  let year = said.y1 ?? said.y2 ?? said.y3 ?? said.y4 ?? '';
  if (year.length === 2) year = `${Number(year) < 50 ? '20' : '19'}${year}`;
  const its = versions.find((v) => ['', v.kind.replace(/\./g, '')].includes(kind) && ['', v.number].includes(number) && ['', v.year].includes(year) && !(v.last && article > v.last));
  return { act: its && `${its.kind} ${its.number}/${its.year}`, number, year };
}

/** The words with a code's name replaced by the former act its number or year says; any other words as typed. */
export function formerCode(typed: string): string {
  if (typed.length > MAX_CHARS) return typed;
  const words = typed.trim().split(/\s+/).join(' ');
  const amended = AMENDED.exec(words);
  if (amended?.groups) return words.slice(0, amended.index) + amended.groups.name + words.slice(amended.index + amended[0].length);
  const article = Number(ARTICLE.exec(words)?.[1] ?? 0);
  for (const [i, { versions, asks }] of CODES.entries()) {
    const after = AFTER[i].exec(words);
    if (after?.groups && !NEW.includes((after.groups.led ?? '').toLowerCase())) {
      const { act, number, year } = versionOf(versions, after.groups, article);
      const old = asks && !number && year > '2006' && year < '2023' && article <= 220 ? OLD_NAME : undefined;
      const tail = words.slice(after.index + after[0].length);
      if (act ?? old) return words.slice(0, after.index) + (act ?? old) + (after.groups.open ? tail.replace(/^([^)\]]*)[)\]]/, '$1') : tail);
    }
    const before = BEFORE[i].exec(words);
    if (before?.groups && !NEW.includes((before.groups.led ?? '').toLowerCase())) {
      const { act, number, year } = versionOf(versions, before.groups, article);
      if (act && number && year) return words.slice(0, before.index) + act + before.groups.between + words.slice(before.index + before[0].length);
    }
  }
  return typed;
}
