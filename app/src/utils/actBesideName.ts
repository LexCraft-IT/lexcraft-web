/**
 * A code's name and an act written with its number and year, side by side (24 December 2026).
 *
 * A code's address does not use the number typed with its name: «art. 80 codice dei contratti pubblici (d.lgs. 50/2016)»
 * opened the text of 2023. Two kinds of name, told apart by a short list:
 * - `VERSIONS`: a name that in time has meant different acts (public contracts, crisis, privacy, road). The act written
 *   with its number is the one meant when it is one of them;
 * - every other code, the Constitution and the names of `ONE_ACT` mean one act, and the act beside them as a rule has
 *   amended it («art. 1129 c.c. (l. 220/2012)»): the name stands.
 * An act written before the name has the article of its own. The search bar leaves the rest to the server, which says
 * what it read or asks (`visualex_api/tools/act_beside_name.py`, this file's twin).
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
const ACT_SOURCE =
  `(?<![\\p{L}\\d_.])(?:${KINDS.map(([words]) => `(${words})`).join('|')}) ?(?:correttivo )?` +
  `(?:(?:n\\.? ?)?(\\d{1,4}) ?/ ?(${YEAR}|\\d{2})(?!\\d)` +
  `|(?:n\\.? ?)?(\\d{1,4}) del (?:\\d{1,2}°? [a-z]+ )?(${YEAR})(?!\\d)` +
  `|(?:del )?\\d{1,2}°?(?: [a-z]+ |[/.-]\\d{1,2}[/.-])(${YEAR}),? ?n\\.? ?(\\d{1,4})(?!\\d))`;
// «codice della crisi, come modificato dal d.lgs. 136/2024»: the decree amends the article, the article is the code's.
const AMENDED_BY =
  /(?:\bmod\.|modific|inserit|aggiunt|sostituit|novellat|abrogat|riformat|aggiornat)[a-zà-ù]*(?: da ultimo)?(?: dal(?:l['’]|la)?| dall['’]?| con| ad opera del(?:la)?)?(?: art\.? ?\d+\S*(?: del(?:la)?)?)? ?$/i;
// What ties the act to the name before it, in a text. A comma alone may open a list of two acts («c.c., l. 241/1990»).
const TIED = /^(?: ?,)? ?(?:\( ?|(?:di cui|approvato|emanato|adottato) (?:al(?:la|l['’])?|con|dal(?:la)?) ?)$/i;
const NEAR = /^ ?,? ?$/;
/** Named acts of one meaning the bar would drop for the number beside them: TUF, TUB, the workers' statute, the GDPR. */
const ONE_ACT = /(?<![\p{L}.])(?:t\.?u\.?[fb]\.?|statuto dei lavoratori|st\. ?lav\.?|gdpr|legge fallimentare|l\. ?fall\.?|cost(?:ituzione|\.))(?!\p{L})/iu;
const ONE_ACT_OWN: ReadonlySet<string> = new Set(['58/1998', '385/1993', '300/1970', '2016/679', '679/2016', '267/1942']);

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
const TAIL = 90;

function namedAct(m: RegExpMatchArray): NamedAct {
  const kind = KINDS[KINDS.findIndex((_, i) => m[i + 1] !== undefined)][1];
  const [slash, slashYear, plain, plainYear, datedYear, dated] = m.slice(KINDS.length + 1);
  return {
    act_type: kind,
    act_number: String(Number(slash ?? plain ?? dated)),
    date: expandTwoDigitYear(slashYear ?? plainYear ?? datedYear),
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

const actsIn = (words: string) => [...words.matchAll(new RegExp(ACT_SOURCE, 'giu'))];

/** What the bar does with a code's name and an act written in full: opens the act, keeps the code (with its own number
 * when that is the act written), or leaves both to the server. Null when no act is beside the name. */
export type BesideName = { act: NamedAct } | { code: string | null } | 'server' | null;

export function actBesideName(input: string, code: string, named: RegExp): BesideName {
  const own = OWN.get(code.toLowerCase());
  if (!own) return null;
  const words = input.replace(/\s+/g, ' ').trim();
  const [first, ...others] = actsIn(words);
  if (!first) return null;
  if ([first, ...others].some((m) => pairOf(namedAct(m)) === own)) return { code: own.split('/')[0] };
  const act = namedAct(first);
  const former = formerCode(code, act.act_number, act.date);
  if (former) return { act: former };
  const before = words.slice(0, first.index);
  if (AMENDED_BY.test(before.slice(-80))) return { code: null };
  return named.test(before) ? 'server' : { act };
}

/** «art. 117 TUB (d.lgs. 72/2016)», «art. 366 c.p.c., come novellato dal d.lgs. 149/2022»: a name before an act that is
 * neither its own nor a version of a code, where the bar has read the act. */
export function readsTheActBeside(input: string, named: RegExp): boolean {
  const words = input.replace(/\s+/g, ' ').trim();
  const [first] = actsIn(words);
  const before = first ? words.slice(0, first.index) : '';
  if (!first || !(ONE_ACT.test(before) || named.test(before))) return false;
  const pair = pairOf(namedAct(first));
  return !ONE_ACT_OWN.has(pair) && ![...OWN.values()].includes(pair) && !Object.values(VERSIONS).some((acts) => pair in acts);
}

/**
 * In a text, what the act after a code's name (ending at `end`) says of it: the version it is, `'contradicted'` when
 * another act is tied to a name of several acts and no link can choose, null when the code stands.
 */
export function actAfterName(text: string, end: number, code: string): NamedAct | 'contradicted' | null {
  if (!VERSIONS[code.toLowerCase()]) return null;
  const own = OWN.get(code.toLowerCase());
  const tail = text.slice(end, end + TAIL).replace(/\s/g, ' ');
  const bare = /^ (?:n\.? ?)?(\d{1,4}) ?\/ ?(\d{4})(?!\d)/.exec(tail);
  const typed = bare && formerCode(code, bare[1], bare[2]);
  if (typed) return { ...typed, date: bare[2] };
  const m = tail.match(new RegExp(ACT_SOURCE, 'iu'));
  if (!m || m.index === undefined) return null;
  const between = tail.slice(0, m.index);
  if (!TIED.test(between) && !NEAR.test(between)) return null;
  const act = namedAct(m);
  if (pairOf(act) === own) return null;
  const former = formerCode(code, act.act_number, act.date);
  if (former) return { ...former, date: act.date };
  return TIED.test(between) ? 'contradicted' : null;
}
