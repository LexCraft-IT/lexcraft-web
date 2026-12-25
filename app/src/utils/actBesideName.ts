/**
 * An act written with its number beside a name that in time has meant several acts (24 December 2026).
 *
 * A code's address does not use the number typed with its name: «art. 80 codice dei contratti pubblici (d.lgs. 50/2016)»
 * opened the text of 2023. `VERSIONS` holds the few names that have meant several acts (public contracts, crisis,
 * privacy, road). Read by the links in a text (`citationMatcher.ts`, `actAfterName`), and by the search bar only for a
 * version typed with the name (`formerCode`): what two acts side by side mean is the server's to say
 * (`citationsTyped`). The API's twin: `visualex_api/tools/act_beside_name.py`.
 */
import { expandTwoDigitYear } from './dateUtils';
import { CODES_TABLE } from './sources/actTypes';

export interface NamedAct {
  act_type: string;
  act_number: string;
  date: string;
}

const KINDS: ReadonlyArray<readonly [string, string]> = [
  ['d\\.? ?lgs\\.?|decreto legislativo', 'decreto legislativo'],
  ['d\\.? ?p\\.? ?r\\.?|decreto del presidente della repubblica', 'decreto del presidente della repubblica'],
  ['d\\.? ?l\\.|dl|decreto[ -]legge', 'decreto legge'],
  ['r\\.? ?d\\.?|regio decreto', 'regio decreto'],
  ['l\\. ?cost\\.?|legge costituzionale', 'legge costituzionale'],
  ['l\\.|legge', 'legge'],
];
const YEAR = '(?:1[89]|20)\\d{2}';
const DAY = '\\d{1,2} ?[°º]?(?: ?[a-z]+ ?|[/.-]\\d{1,2}[/.-])';
// The day written in full comes first: «d.lgs. 31/03/2023 n. 36» is no act 31 of the year 3.
const ACT_SOURCE =
  `(?<![\\p{L}\\d_.])(?:${KINDS.map(([words]) => `(${words})`).join('|')})(?!\\p{L}) ?(?:correttivo )?(?:del(?:l['’]| ) ?)?` +
  `(?:${DAY}(${YEAR}),? ?n\\.? ?(\\d{1,5})(?!\\d)` +
  `|(?:n\\.? ?)?(\\d{1,5}) ?/ ?(${YEAR}|\\d{2})(?!\\d| ?/ ?\\d)` +
  `|(?:n\\.? ?)?(\\d{1,5}),? ?(?:del(?:l['’]| ) ?)?(?:${DAY})?(${YEAR})(?!\\d))`;
// What ties the act to the name before it. A comma alone may open a list of two acts («c.c., l. 241/1990»).
const TIED = /^(?: ?,)? ?(?:[([] ?)?(?:(?:di cui |approvat[oa] |emanat[oa] |adottat[oa] |nel testo di cui )(?:al(?: |la |l['’] ?)?|con(?: il| la| l['’])? ?|dal(?: |la |l['’] ?)?) ?)?$/i;
const NEAR = /^ ?,? ?$/;
const AMENDED = /^[ ,(]*(?:come |così come |nel testo )?(?:mod(?:if)?\.|modificat[oa]|sostituit[oa]|introdott[oa]|aggiunt[oa]|inserit[oa]|novellat[oa])(?: ed? integrat[oa])?(?: da ultimo)?(?: ad opera)? d(?:a|e)(?:l|lla|ll['’])? ?$|^[ ,(]*(?:come |così come )?(?:modificat|sostituit)[oa] con(?: il| la| l['’])? ?$/i;
const AN_ARTICLE = /^[ ,(]*art/i;

/** The acts each name has meant before the one of today: «number/year» → type and day. */
const VERSIONS: Readonly<Record<string, Readonly<Record<string, readonly [string, string]>>>> = {
  'codice dei contratti pubblici': { '50/2016': ['decreto legislativo', '2016-04-18'], '163/2006': ['decreto legislativo', '2006-04-12'] },
  "codice della crisi d'impresa e dell'insolvenza": { '267/1942': ['regio decreto', '1942-03-16'] },
  'codice in materia di protezione dei dati personali': { '675/1996': ['legge', '1996-12-31'] },
  'codice della strada': { '393/1959': ['decreto del presidente della repubblica', '1959-06-15'], '1740/1933': ['regio decreto', '1933-12-08'] },
};
const OWN = new Map(
  Object.entries(CODES_TABLE).filter(([, urn]) => urn.includes(';'))
    .map(([name, urn]) => [name.toLowerCase(), `${urn.split(';')[1].split(':')[0]}/${urn.split(':')[1].slice(0, 4)}`]),
);
const TAIL = 110;

function namedAct(m: RegExpMatchArray): NamedAct {
  const kind = KINDS[KINDS.findIndex((_, k) => m[k + 1] !== undefined)][1];
  const [datedYear, dated, slash, slashYear, plain, plainYear] = m.slice(KINDS.length + 1);
  return {
    act_type: kind,
    act_number: String(Number(dated ?? slash ?? plain)),
    date: expandTwoDigitYear(datedYear ?? slashYear ?? plainYear),
  };
}

const pairOf = (act: { act_number?: string; date?: string }): string => `${act.act_number ?? ''}/${act.date?.slice(0, 4) ?? ''}`;

/** «codice dei contratti pubblici 50/2016», «… 2016»: the number, or for the contracts the year, says the version. */
export function formerCode(code: string, number?: string, date?: string): NamedAct | null {
  const year = date?.slice(0, 4);
  const name = code.toLowerCase();
  const found = Object.entries(VERSIONS[name] ?? {}).find(([pair]) => pair === `${number}/${year}`
    || (name === 'codice dei contratti pubblici' && !number && year !== undefined && pair.endsWith(`/${year}`)));
  return found ? { act_type: found[1][0], act_number: found[0].split('/')[0], date: found[1][1] } : null;
}

/** The name still meant a former act in `year`, before the one of today came. */
function meantAnother(code: string, year: string): boolean {
  const own = OWN.get(code)?.split('/')[1];
  return own !== undefined && year < own && Object.keys(VERSIONS[code] ?? {}).some((pair) => pair.split('/')[1] <= year);
}

/**
 * In a text, what the act after a code's name (ending at `end`) says of it: the version it is, `'contradicted'` when the
 * act beside it leaves a doubt and no link can choose, null when the code stands.
 */
export function actAfterName(text: string, end: number, code: string): NamedAct | 'contradicted' | null {
  const name = code.toLowerCase();
  if (!VERSIONS[name]) return null;
  const tail = text.slice(end, end + TAIL).replace(/\s/g, ' ');
  const bare = /^ (?:n\.? ?)?(\d{1,4}) ?\/ ?(\d{4})(?!\d)/.exec(tail);
  const typed = bare && formerCode(code, bare[1], bare[2]);
  if (typed) return { ...typed, date: bare[2] };
  const m = tail.match(new RegExp(ACT_SOURCE, 'iu'));
  if (!m || m.index === undefined) return null;
  const between = tail.slice(0, m.index);
  const tied = TIED.test(between);
  const near = NEAR.test(between);
  const act = namedAct(m);
  if (!(tied || near || AMENDED.test(between)) || pairOf(act) === OWN.get(name)) return null;
  const former = formerCode(code, act.act_number, act.date);
  // «(d.lgs. 50/2016, art. 80)»: the act has an article of its own.
  if (former && (tied || near) && !AN_ARTICLE.test(tail.slice(m.index + m[0].length))) return { ...former, date: act.date };
  // An act of the years of the code of today speaks of it; one written after a comma alone may be another citation.
  return former || (!(near && between.includes(',')) && meantAnother(name, act.date)) ? 'contradicted' : null;
}
