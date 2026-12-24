/**
 * An act written with its type, number and year wins over the name of a code beside it (24 December 2026).
 *
 * A code's address does not use the number typed with its name: «art. 80 d.lgs. 50/2016 codice dei contratti pubblici»
 * opened the text of 2023 under the number of 2016. Read by the search bar (`citationParser`) and by the links in a
 * text (`citationMatcher`); the API's twin is `visualex_api/tools/act_beside_name.py`.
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
const CODE_WORD = /cod(?:ice|\.)|c\.? ?c|c\.? ?p|\bt\.?u\b|norme|disp|preleggi/i;

/** The three codes of public contracts had one name. */
const FORMER: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'codice dei contratti pubblici': { '50/2016': '2016-04-18', '163/2006': '2006-04-12' },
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

/** «codice dei contratti pubblici 50/2016», «… 2016»: the number or the year typed with the name is a former code's. */
export function formerCode(code: string, number?: string, date?: string): NamedAct | null {
  const year = date?.slice(0, 4);
  const found = Object.entries(FORMER[code.toLowerCase()] ?? {})
    .find(([pair]) => pair === `${number}/${year}` || (!number && year !== undefined && pair.endsWith(`/${year}`)));
  return found ? { act_type: 'decreto legislativo', act_number: found[0].split('/')[0], date: found[1] } : null;
}

/**
 * The act written in full in a search that also names `code`; `contradicted` when the name comes first and the act
 * never was that code. `own` is the code's number, when its own decree is written; null when the code stands.
 */
export function actOverCode(input: string, code: string): { act: NamedAct; contradicted: boolean } | { own: string } | null {
  const own = OWN.get(code.toLowerCase());
  if (!own) return null;
  const words = input.replace(/\s+/g, ' ').trim();
  const found = [...words.matchAll(new RegExp(ACT_SOURCE, 'giu'))]
    .filter((m) => !AMENDED_BY.test(words.slice(Math.max(0, m.index - 80), m.index)));
  if (found.length === 0) return null;
  if (found.some((m) => pairOf(namedAct(m)) === own)) return { own: own.split('/')[0] };
  const act = namedAct(found[0]);
  const former = formerCode(code, act.act_number, act.date);
  if (former) return { act: former, contradicted: false };
  return { act, contradicted: !CODE_WORD.test(words.slice(found[0].index + found[0][0].length)) };
}

/**
 * In a text, what the act after a code's name (ending at `end`) says of it: the former code it is, `'contradicted'` when
 * another act is tied to the name, null when the code stands.
 */
export function actAfterName(text: string, end: number, code: string): NamedAct | 'contradicted' | null {
  const own = OWN.get(code.toLowerCase());
  if (!own) return null;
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
