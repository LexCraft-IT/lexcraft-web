/**
 * A court decision as lawyers type or paste it in the palette (design 2026-10-05 §1). It reads
 * only an input that starts with a court, so it never takes a norm away from the norm parser;
 * what it cannot read whole is null. The section is kept in the source's short codes ("III",
 * "U", "L", "F"): the route resolves it, as it does for the page's address.
 *
 * Runs on every keystroke: every pattern is flat (no nested quantifiers) and the text scanned
 * is capped, so a long paste cannot make it backtrack.
 */
import type { DecisionArchive, DecisionReference } from '../types/decisions';
import { FIRST_YEAR, MAX_NUMERO } from './decisionLinks';
import { ARTICLE_SUFFIX_ALTERNATION } from './articleSuffixes';
import { expandTwoDigitYear } from './dateUtils';
import { EU_MAX_NUMERO } from './euCourts';
import { EDU_STATE_NAMES, eduApplicationYear, eduJudgmentDay } from './eduCourt';
import { ADMIN_MAX_NUMERO, SEATS } from './adminCourts';

const MAX_SCANNED = 600;

/** `[start, end)` of some words of the input. */
export type DecisionWords = readonly [number, number];

/**
 * A citation read, with where it was read: `headEnd` is the end of the court's name (0 when the
 * words name none), `words` the pieces that gave the number and the year (the number, a date, the
 * deposit), all as offsets of the input given. The scanner of running text uses them to end a span
 * where the citation ends.
 */
export interface DecisionCitationRead {
  reference: DecisionReference;
  headEnd: number;
  words: readonly DecisionWords[];
}

const wordsOf = (m: RegExpExecArray | null, base: number): DecisionWords[] =>
  m ? [[base + m.index, base + m.index + m[0].length]] : [];

// The words of a court head, kept as sources so the scanner of running text (decisionCitationMatcher.ts)
// reads the same vocabulary without the start anchor.
const COST_SOURCE = 'corte\\s+cost(?:ituzionale)?\\.?|c\\.\\s*cost\\.?';
const CASS_SOURCE = 'cass(?:azione)?\\.?';
const SEZIONI_UNITE_SOURCE = 's\\.?\\s*u\\.?(?=\\s*,?\\s*(?:n\\.?\\s*)?\\d)';
/** Cassazione and Corte costituzionale, as a head: the name followed by a separator. */
export const COURT_HEAD_SOURCE = `(?:${COST_SOURCE}|${CASS_SOURCE})(?=[\\s,]|$)`;
/** «S.U.» / «SU» before a number: the Sezioni Unite of the Cassazione, the court left unwritten. */
export const SEZIONI_UNITE_HEAD_SOURCE = `(?:${SEZIONI_UNITE_SOURCE})(?=[\\s,]|$)`;
const COURT = new RegExp(`^\\s*(?:(${COST_SOURCE})|(${CASS_SOURCE})|(${SEZIONI_UNITE_SOURCE}))(?=[\\s,]|$)`, 'i');
const ARCHIVE = /\b(civ(?:ile)?|pen(?:ale)?)\b/i;
// A sub-section ("VI-1") is read but its suffix dropped: the server's normalize_section does not know it.
/** «Sez. U», «sezione III», «Sez. 6-1»: a section written without the court before it. */
export const SECTION_HEAD_SOURCE =
  '\\bsez(?:ione|ioni)?\\.?\\s*(un(?:ite)?\\.?|lav(?:oro)?\\.?|fer(?:iale)?\\.?|[IVX]{1,4}(?:-[1-9L])?|[1-7](?:-[1-9L])?|[LUF])(?=[\\s,.]|$)';
const SECTION = new RegExp(`${SECTION_HEAD_SOURCE}|\\b(SU|S\\.U\\.)(?=[\\s,]|$)`, 'i');
// A pair "n. 10787/2024" or "n. 10787 del 2024". A two-digit year after "del" that opens a date
// ("del 21 aprile", "del 15/12/1999") is a day, not a year; the date's own year is read below.
// The bare "10787/2024" must not be a piece of a date either.
const NUMBER_YEAR =
  /\bn(?:\.|um(?:ero)?\.?)?\s*(\d{1,6})\s*(?:\/(\d{4}|\d{2})(?![/.-]\d)|del\s+(?:(\d{4})|(\d{2})(?![\s/.-]*\d|\s+[a-zà-ù])))\b|(?<![\d/.-])\b(\d{1,6})\s*\/\s*(\d{4}|\d{2})(?![/.-]?\d)\b/i;
const NUMBER_ONLY = /\bn(?:\.|um(?:ero)?\.?)?\s*(\d{1,6})\b/i;
/**
 * A number and a four-digit year a space apart («n. 42 2026», «10787 2024»), read in the palette only (`freeOrder`),
 * where a court is written: in a running text two numbers side by side are not a citation's.
 */
/** A section and its number, blanked (same length) before a spaced pair is looked for: «sez. 3 2024» is no decision 3. */
const SECTION_WORDS = /\bsez(?:ione|ioni)?\.?\s*[^\s,]+/gi;
const blankSections = (rest: string): string => rest.replace(SECTION_WORDS, (m) => ' '.repeat(m.length));
const NUMBER_SPACE_YEAR = /(?:\bn(?:\.|um(?:ero)?\.?)?\s*)?(?<![\d/.-])\b(\d{1,6})\s+(\d{4})\b(?![/.-]?\d)/i;
// The Cassazione numbers a decision when it is deposited: "dep." with a full date or a bare year.
const DEPOSIT_YEAR =
  /\bdep(?:\.|osit(?:ata|ato|o))?\s*(?:il\s+)?(?:\d{1,2}[°º]?\s+[a-zà-ù]{3,9}\s+(\d{4})|\d{1,2}[/.-]\d{1,2}[/.-](\d{4})|(\d{4}))\b/i;
const DATE_YEAR =
  /\b\d{1,2}[°º]?\s+(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(\d{4})\b|\b\d{1,2}[/.-]\d{1,2}[/.-](\d{4})\b/i;

const DATE_YEARS = new RegExp(DATE_YEAR.source, 'gi');

/**
 * The Corte costituzionale numbers a decision by the year it is deposited, and Normattiva's notes write the days
 * as a range, decided to deposited: «con sentenza 4 dicembre 2013 - 13 gennaio 2014, n. 1» is the 1/2014. The
 * date read is the last one written before the number (`at`), else the first one there is (T202).
 */
function depositDate(rest: string, at: number | undefined): RegExpExecArray | null {
  let last: RegExpExecArray | null = null;
  DATE_YEARS.lastIndex = 0;
  for (let m = DATE_YEARS.exec(rest); m; m = DATE_YEARS.exec(rest)) {
    if (at !== undefined && m.index >= at) break;
    last = m;
  }
  return last ?? DATE_YEAR.exec(rest);
}

// The courts of the Union (design 2026-10-12 §3.4, Q13): a court's name, a case number, or both; the
// case's letter names the court (C: the Court of Justice, T: the General Court), whatever name precedes
// it. A case before 1989 has no letter and is read only after the court's name and «causa». The Python API's citation.py
// reads the same words: both are pinned to the golden file's decision_citations.
const DASH = '[-\u2010\u2011\u2012\u2013\u2014]';
/** A dash as the Union's case numbers are written with (a hyphen, a non-breaking hyphen, an en dash…). */
export const EU_DASH = DASH;
const TAX_COURT = /^\s*(?:corte|c\.)\s*(?:di\s+)?giust(?:izia)?\.?\s*trib/i;
const EU_COURT_SOURCE =
  "cgue|c\\.\\s*g\\.\\s*u\\.\\s*e\\.?|cgce|corte\\s+giust(?:izia)?\\.?|c\\.\\s*giust\\.?|corte\\s+di\\s+giustizia|trib(?:unale)?\\.?\\s+(?:ue|dell['’]\\s*unione\\s+europea|i\\s+grado|di\\s+primo\\s+grado)";
/** The Court of Justice and the General Court, as a head. */
export const EU_COURT_HEAD_SOURCE = `(?:${EU_COURT_SOURCE})(?=[\\s,.;:(]|$)`;
const EU_COURT = new RegExp(`^\\s*${EU_COURT_HEAD_SOURCE}`, 'i');
const EU_CASE = new RegExp(`(?<![\\w/])([CT])\\s*${DASH}?\\s*(\\d{1,4})\\s*/\\s*(\\d{4}|\\d{2})(?![\\d/])`, 'i');
const EU_CASE_FIRST = new RegExp(`^\\s*(?:causa\\s+|cause\\s+riunite\\s+)?[CT]\\s*${DASH}?\\s*\\d`, 'i');
const OLD_CASE = /\bcausa\s+(\d{1,4})\s*[-/]\s*(\d{2})(?![\d/])/i;

/** The reference to a court of the Union, null when the words name one without a case that can be
 *  read, undefined when they name neither. */
function euReference(text: string, now: Date): DecisionCitationRead | null | undefined {
  if (TAX_COURT.test(text)) return undefined;
  const court = EU_COURT.exec(text);
  if (!court && !EU_CASE_FIRST.test(text)) return undefined;
  const found = EU_CASE.exec(text);
  let ref: DecisionReference;
  let words: DecisionWords[];
  if (found) {
    words = wordsOf(found, 0);
    ref = {
      corte: found[1].toUpperCase() === 'C' ? 'corte_giustizia_ue' : 'tribunale_ue',
      numero: Number(found[2]),
      anno: Number(expandTwoDigitYear(found[3])),
    };
  } else {
    const old = court ? OLD_CASE.exec(text) : null;
    if (!old || court![0].trim().toLowerCase().startsWith('trib')) return null;
    words = wordsOf(old, 0);
    ref = { corte: 'corte_giustizia_ue', numero: Number(old[1]), anno: Number(expandTwoDigitYear(old[2])) };
  }
  if (ref.numero < 1 || ref.numero > EU_MAX_NUMERO || ref.anno < FIRST_YEAR[ref.corte] || ref.anno > now.getFullYear()) return null;
  return { reference: ref, headEnd: court ? court[0].length : 0, words };
}

// The European Court of Human Rights (core design 2026-12-12-ecthr-reader §3.2): the court's name, or, with
// no court, words that open with a case against a State («Torreggiani e altri c. Italia, …»), and always
// «ric. n. 43517/09». The application number is what the reader looks for: a bare «n. 30562/04» after the
// Court's name stays unread, as the golden file has it. With no court the respondent must be a State of the
// Council of Europe and the name must open the words: «Trib. Milano, Rossi c. Bianchi, ric. n. 1234/2019» is
// another court's case. «CEDU, art. 8» is the Convention, not the Court. The Python API's citation.py reads
// the same words.
const EDU_COURT_SOURCE =
  "corte\\s+edu|c\\.\\s*edu|corte\\s+europea\\s+dei\\s+diritti\\s+dell['’]\\s*uomo|corte\\s+eur\\.?\\s*dir\\.?\\s*uomo|corte\\s+di\\s+strasburgo|cedu(?!\\s*,?\\s*art)";
/** The European Court of Human Rights, as a head. */
export const EDU_COURT_HEAD_SOURCE = `(?:${EDU_COURT_SOURCE})(?=[\\s,.;:(]|$)`;
const EDU_COURT = new RegExp(`^\\s*${EDU_COURT_HEAD_SOURCE}`, 'i');
const EDU_APPLICATION = /\bric(?:c|orso|orsi)?\.?\s*(?:n(?:n|um(?:ero|eri)?)?\.?|n[°ºo]\.?)?\s*(\d{1,6})\s*\/\s*(\d{4}|\d{2})(?![\d/])/i;
const EDU_STATES = [...EDU_STATE_NAMES].sort((a, b) => b.length - a.length || a.localeCompare(b))
  .map((name) => name.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&').replace(/ /g, '\\s+')).join('|');
// «Torreggiani e altri c. Italia»: an applicant (no comma, no figure, not another court's name), «c.», a State.
const EDU_CASE_NAME = new RegExp(
  '^\\s*(?!(?:trib|app|corte|c\\.\\s*app|g\\.?\\s*d\\.?\\s*p|giudice|tar|t\\.\\s*a\\.\\s*r|cons|cass|garante|comm|ctp|ctr)(?![a-z]))'
  + `[^,;:\\d]{1,80}?\\s+c\\.\\s+(?:${EDU_STATES})(?=[\\s,.;:(]|$)`,
  'i',
);
const EDU_MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const EDU_DATE = new RegExp(
  `\\b(\\d{1,2})[°º]?\\s+(${EDU_MONTHS.join('|')})\\s+(\\d{4})\\b|(?<![\\d/.-])(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4})(?![\\d/.-])`,
  'i',
);

/** The reference to the European Court of Human Rights: the application's number and year, and the
 *  day of the judgment when the words write it. Null when they name the Court but no application
 *  that can be read (or a day that cannot be the judgment's); undefined when they name neither the
 *  Court nor a case with its application. */
function eduReference(text: string, now: Date): DecisionCitationRead | null | undefined {
  const court = EDU_COURT.exec(text);
  const application = EDU_APPLICATION.exec(text);
  if (!court && !(application && EDU_CASE_NAME.test(text))) return undefined;
  if (!application) return null;
  const numero = Number(application[1]);
  const anno = application[2].length === 4 ? Number(application[2]) : eduApplicationYear(application[2]);
  if (numero < 1 || numero > MAX_NUMERO || anno < FIRST_YEAR.corte_edu || anno > now.getFullYear()) return null;
  const ref: DecisionReference = { corte: 'corte_edu', numero, anno };
  const words = wordsOf(application, 0);
  const dated = EDU_DATE.exec(text);
  if (dated) {
    const [day, month, year] = dated[2]
      ? [dated[1], String(EDU_MONTHS.indexOf(dated[2].toLowerCase()) + 1), dated[3]]
      : [dated[4], dated[5], dated[6]];
    const written = eduJudgmentDay(`${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`, anno, now);
    if (!written) return null;
    ref.data = written;
    words.push(...wordsOf(dated, 0));
  }
  return { reference: ref, headEnd: court ? court[0].length : 0, words };
}

// The administrative courts (design 2026-10-12-administrative-courts §4): the Consiglio di Stato, the
// C.G.A.R.S., a TAR named by its region and perhaps its seat, the T.R.G.A. by its seat. The Python
// API's citation.py reads the same words; a parere is its alone to name (the palette leaves it).
const ADMIN_COURT_SOURCE =
  '(?:(cons(?:iglio)?\\.?\\s*(?:di\\s+)?st(?:ato)?\\.?|c\\.\\s*d\\.\\s*s\\.?|cds)'
  + '|(c\\.\\s*g\\.\\s*a\\.\\s*r\\.\\s*s\\.?|c\\.\\s*g\\.\\s*a\\.?|cgars|consiglio\\s+di\\s+giustizia\\s+amministrativa(?:\\s+per\\s+la\\s+regione\\s+siciliana)?)'
  + '|(t\\.\\s*r\\.\\s*g\\.\\s*a\\.?|trga|tribunale\\s+regionale\\s+di\\s+giustizia\\s+amministrativa)'
  + '|(t\\.\\s*a\\.\\s*r\\.?|tar|tribunale\\s+amministrativo(?:\\s+regionale)?))(?=[\\s,.;:(]|$)';
/** The Consiglio di Stato, the C.G.A.R.S., the TAR and the T.R.G.A., as a head. */
export const ADMIN_COURT_HEAD_SOURCE = ADMIN_COURT_SOURCE;

// «C.d.S.» and «CdS» are also the codice della strada. After an article citation or a preposition it is
// the code: «art. 142 c.d.s.», «art. 142, comma 8, C.d.S.», «art. 142 del c.d.s.», «in violazione del C.d.S.».
const ABBREVIATED_CDS = /^(?:c\.\s*d\.\s*s\.?|cds)$/;
const ARTICLE_NUMBER = `\\d+(?:\\s*(?:-\\s*)?(?:${ARTICLE_SUFFIX_ALTERNATION})\\b)?`;
const AFTER_ARTICLE = new RegExp(
  `(?<![\\p{L}\\p{N}])art(?:t|icol[oi])?\\.?\\s*${ARTICLE_NUMBER}(?:\\s*(?:,|\\be\\b)\\s*${ARTICLE_NUMBER})*` +
    `(?:\\s*(?:,\\s*)?(?:comm[ai]|co\\.)\\s*${ARTICLE_NUMBER}(?:\\s*(?:,|\\be\\b)\\s*${ARTICLE_NUMBER})*)*` +
    `(?:\\s*,)?(?:\\s+del)?\\s*$`,
  'u',
);
const AFTER_PREPOSITION = /(?<![\p{L}\p{N}])(?:del|al|dal|nel)\s*$/u;
// A section of the Consiglio di Stato right after («C.d.S., sez. IV», «C.d.S., Ad. plen.») names the court.
const SECTION_AFTER = /^\s*,?\s*(?:sez(?:ion[ei])?\.?(?![\p{L}\p{N}])|ad(?:unanza)?\.?\s*plen)/u;
/** How far before a head the article or the preposition may stand. */
const CDS_REACH = 80;

/**
 * Whether the head at `[start, end)` of `folded` (lower case, as `foldForSearch` makes it) is the
 * codice della strada and not the Consiglio di Stato: «c.d.s.» or «cds» right after an article
 * citation («art. N[-suffix][, comma M][,] [del]») or after «del», «al», «dal», «nel», unless a
 * section follows it («C.d.S., sez. IV», «C.d.S., Ad. plen.»: then it is the court). The one rule of
 * both readers of a text (`decisionCitationMatcher`, the find window's `followsDecisionMarker`).
 */
export function isCodiceDellaStrada(folded: string, start: number, end: number): boolean {
  if (!ABBREVIATED_CDS.test(folded.slice(start, end).trim().replace(/[\s.,;:(]+$/, ''))) return false;
  if (SECTION_AFTER.test(folded.slice(end, end + 30))) return false;
  const before = folded.slice(Math.max(0, start - CDS_REACH), start);
  return AFTER_PREPOSITION.test(before) || AFTER_ARTICLE.test(before);
}
const ADMIN_COURT = new RegExp(`^\\s*${ADMIN_COURT_SOURCE}`, 'i');
const ADMIN_SECTION =
  /\bsez(?:ione)?\.?\s*(?:(i{1,3}|iv|v|vi{0,3}|ix|x|[1-9]|10)(?:\s*-?\s*(bis|ter|quater))?(?=[\s,.;]|$))|\b(ad(?:unanza)?\.?\s*plen(?:aria)?\.?)/i;
const ADMIN_KIND = /\b(sent(?:enza)?|ord(?:inanza)?|decr(?:eto)?|par(?:ere)?)\b\.?/i;
const KIND_FAMILY: ReadonlyArray<readonly [string, string]> = [['sent', 'sentenza'], ['ord', 'ordinanza'], ['decr', 'decreto'], ['par', 'parere']];
const ARABIC_ROMAN: Record<string, string> = { '1': 'I', '2': 'II', '3': 'III', '4': 'IV', '5': 'V', '6': 'VI', '7': 'VII', '8': 'VIII', '9': 'IX', '10': 'X' };

/** «Valle d’Aosta» → «valle d aosta», as tar_seats.fold writes it: no case, accents or punctuation. */
function fold(name: string): string {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
}
const SEAT_BY_FOLD = new Map(Object.entries(SEATS).map(([slug, [sede]]) => [fold(sede), slug]));
const REGION_BY_FOLD = new Map(Object.values(SEATS).map(([, regione]) => [fold(regione), regione]));

/** The first name of `names` that `head` holds as whole words. */
function namedIn<T>(head: string, names: Map<string, T>): T | undefined {
  const words = ` ${fold(head)} `;
  for (const [folded, value] of names) if (words.includes(` ${folded} `)) return value;
  return undefined;
}

/** The reference to an administrative court; null when the words name one but nothing the palette
 *  can read (a parere among them), undefined when they name none. */
function adminReference(text: string, now: Date, freeOrder = false): DecisionCitationRead | null | undefined {
  const court = ADMIN_COURT.exec(text);
  if (!court) return undefined;
  const rest = text.slice(court[0].length);
  const corte = court[1] ? 'consiglio_di_stato' : court[2] ? 'cgars' : 'tar';
  const ref: Partial<DecisionReference> = { corte };
  if (corte === 'tar') {
    const head = rest.slice(0, 80);
    const seat = namedIn(head, SEAT_BY_FOLD);
    const region = namedIn(head, REGION_BY_FOLD);
    const seatsOfRegion = region ? Object.entries(SEATS).filter(([, s]) => s[1] === region) : [];
    if (seat !== undefined && (region === undefined || SEATS[seat][1] === region)) ref.sede = seat;
    else if (court[3] || region === undefined) return null; // a T.R.G.A. with no seat, a TAR with no region known
    else if (seatsOfRegion.length === 1) ref.sede = seatsOfRegion[0][0]; // a region with one seat names it
    else ref.regione = region;
  }
  const kind = ADMIN_KIND.exec(rest);
  const word = kind ? kind[1].toLowerCase() : '';
  const family = word ? KIND_FAMILY.find(([prefix]) => word.startsWith(prefix))?.[1] : undefined;
  if (family === 'parere') return null;
  const spaced = freeOrder && !NUMBER_YEAR.test(rest) ? NUMBER_SPACE_YEAR.exec(blankSections(rest)) : null;
  const pair = spaced ? null : NUMBER_YEAR.exec(rest);
  const dated = DATE_YEAR.exec(rest);
  const only = pair || spaced ? null : NUMBER_ONLY.exec(rest);
  const numeroRaw = spaced ? spaced[1] : pair ? pair[1] ?? pair[5] : only?.[1];
  const pairYear = spaced ? spaced[2] : pair ? pair[2] ?? pair[3] ?? pair[4] ?? pair[6] : undefined;
  const yearRaw = pairYear ?? dated?.[1] ?? dated?.[2];
  if (numeroRaw === undefined || yearRaw === undefined) return null;
  const numero = Number(numeroRaw);
  const anno = Number(expandTwoDigitYear(yearRaw));
  if (numero < 1 || numero > ADMIN_MAX_NUMERO || anno < FIRST_YEAR[corte] || anno > now.getFullYear()) return null;
  ref.numero = numero;
  ref.anno = anno;
  const section = ADMIN_SECTION.exec(rest);
  if (section?.[3]) ref.sezione = 'plenaria';
  else if (section?.[1]) {
    const head = section[1].toUpperCase();
    ref.sezione = (ARABIC_ROMAN[head] ?? head) + (section[2] ? `-${section[2].toLowerCase()}` : '');
  }
  if (family) ref.tipo = family;
  const base = court[0].length;
  const words = [...wordsOf(spaced ?? pair ?? only, base), ...(pairYear === undefined ? wordsOf(dated, base) : [])];
  return { reference: ref as DecisionReference, headEnd: base, words };
}

function sectionCode(raw: string): string {
  const s = raw.replace(/\./g, '').toLowerCase().split('-')[0];
  if (s.startsWith('un')) return 'U';
  if (s.startsWith('lav')) return 'L';
  if (s.startsWith('fer')) return 'F';
  return s.toUpperCase();
}

const stripDots = (w: string): string => w.replace(/\./g, '').toLowerCase();

/**
 * The citation the input starts with, and where its words are. Same reading as `parseDecisionCitation`,
 * which returns only the reference.
 */
export function readDecisionCitation(
  input: string,
  options: { aliasTriggers?: string[]; now?: Date; freeOrder?: boolean } = {},
): DecisionCitationRead | null {
  const now = options.now ?? new Date();
  const lead = input.length - input.trimStart().length;
  const text = input.trim().slice(0, MAX_SCANNED);
  const first = text.split(/[\s.,]+/, 1)[0]?.toLowerCase() ?? '';
  if (options.aliasTriggers?.some((t) => stripDots(t) === first)) return null;
  const court = COURT.exec(text);
  if (!court) {
    const spaced = text.replace(/\s/g, ' ');
    if (TAX_COURT.test(spaced)) return null;
    const eu = euReference(spaced, now);
    const named = eu !== undefined ? eu : adminReference(spaced, now, options.freeOrder);
    const found = named !== undefined ? named : eduReference(spaced, now) ?? null;
    return found && shifted(found, lead);
  }
  const corte = court[1] ? 'corte_costituzionale' : 'cassazione';
  const rest = text.slice(court[0].length);

  const spaced = options.freeOrder && !NUMBER_YEAR.test(rest) ? NUMBER_SPACE_YEAR.exec(blankSections(rest)) : null;
  const pair = spaced ? null : NUMBER_YEAR.exec(rest);
  const only = pair || spaced ? null : NUMBER_ONLY.exec(rest);
  const numero = spaced ? Number(spaced[1]) : pair ? Number(pair[1] ?? pair[5]) : Number(only?.[1]);
  const pairYear = spaced ? spaced[2] : pair ? pair[2] ?? pair[3] ?? pair[4] ?? pair[6] : undefined;
  const dep = corte === 'cassazione' ? DEPOSIT_YEAR.exec(rest) : null;
  const date = corte === 'corte_costituzionale' ? depositDate(rest, (spaced ?? pair ?? only)?.index) : DATE_YEAR.exec(rest);
  const rawYear = dep ? dep[1] ?? dep[2] ?? dep[3] : pairYear ?? date?.[1] ?? date?.[2];
  const anno = rawYear ? Number(expandTwoDigitYear(rawYear)) : undefined;
  if (!Number.isInteger(numero) || anno === undefined) return null;
  if (numero < 1 || numero > MAX_NUMERO || anno < FIRST_YEAR[corte] || anno > now.getFullYear()) return null;

  const ref: DecisionReference = { corte, numero, anno };
  if (corte === 'cassazione') {
    const archive = ARCHIVE.exec(rest);
    if (archive) ref.archivio = (archive[1].toLowerCase().startsWith('civ') ? 'civile' : 'penale') as DecisionArchive;
    if (court[3]) ref.sezione = 'U';
    const section = SECTION.exec(rest);
    if (section) ref.sezione = section[2] ? 'U' : sectionCode(section[1]);
  }
  const base = court[0].length;
  const words = [...wordsOf(spaced ?? pair ?? only, base), ...wordsOf(dep ?? (pairYear === undefined ? date : null), base)];
  return shifted({ reference: ref, headEnd: base, words }, lead);
}

/**
 * Any court's head, wherever it stands: for the palette's words written in another order («sent n. 42 2026 corte
 * costituzionale», «10787/2024 Cass. civ.»). Courts the palette reads only.
 */
/** The words that may stand beside a court in a citation: a kind, «n.», «del», an archive, a section, numbers. */
const CITATION_FILLER = /^(?:sent(?:enza|enze)?|ord(?:inanza)?|decr(?:eto)?|n|num(?:ero)?|del|civ(?:ile)?|pen(?:ale)?|sez(?:ione)?|un(?:ite)?|[ivx]{1,4}|\d{1,6})$/i;
const citationPiecesOnly = (words: string): boolean => words.split(/[\s.,;:/]+/).filter(Boolean).every((word) => CITATION_FILLER.test(word));

const COURT_ANYWHERE = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${COURT_HEAD_SOURCE}|${ADMIN_COURT_SOURCE}|${EU_COURT_HEAD_SOURCE})`,
  'giu',
);

/**
 * The reference a lawyer typed in the palette, or null (design 2026-10-05 §1). The court leads, as
 * `readDecisionCitation` wants; when it does not, the court written after a number is put first and read again
 * (the owners' walkthrough of 12 December 2026: «Dobbiamo assolutamente migliorare la logica di parsing delle
 * sentenze»), and a number and its year may stand a space apart. A court alone, or a number with no court, is null:
 * the palette says what is missing instead of reading a topic.
 */
export function parseDecisionCitation(
  input: string,
  options: { aliasTriggers?: string[]; now?: Date } = {},
): DecisionReference | null {
  const free = { ...options, freeOrder: true };
  const direct = readDecisionCitation(input, free)?.reference;
  if (direct) return direct;
  const text = input.trim().slice(0, MAX_SCANNED);
  const first = text.split(/[\s.,]+/, 1)[0]?.toLowerCase() ?? '';
  if (options.aliasTriggers?.some((t) => stripDots(t) === first)) return null;
  COURT_ANYWHERE.lastIndex = 0;
  for (let head = COURT_ANYWHERE.exec(text); head; head = COURT_ANYWHERE.exec(text)) {
    const before = text.slice(0, head.index);
    // Only the pieces of a citation before the court: a norm there («d.lgs. 231/2001 Cass. pen.») is the norm's.
    if (head.index === 0 || !/\d/.test(before) || !citationPiecesOnly(before)) continue;
    const rotated = `${text.slice(head.index)} ${before}`;
    const read = readDecisionCitation(rotated, free)?.reference;
    if (read) return read;
  }
  return null;
}

/**
 * Whether the words are the usual way a judgment of the European Court of Human Rights is cited, by the name of the
 * case and not by its application: «CEDU Contrada c. Italia», «CEDU, Contrada c. Italia (n. 3), 14 aprile 2015»,
 * «Contrada c. Italia (n. 3)». The core finds a judgment by the application's number only (`hudoc.find_query`; its
 * `/search_decisions` does not know the Court), so such words cannot be opened: the palette asks for «ric. n.» instead
 * of searching them as a topic. False when an application is written (the citation is then read, or refused, by
 * `parseDecisionCitation`), and for «CEDU, art. 8», which is the Convention.
 */
export function namesEduCaseWithoutApplication(input: string): boolean {
  const text = input.trim().slice(0, MAX_SCANNED);
  if (EDU_APPLICATION.test(text)) return false;
  const court = EDU_COURT.exec(text);
  // With no head of the Court, the Commission of the Union as applicant («Commissione c. Italia») and the Court of Justice
  // or the General Court as head («CGUE Rossi c. Italia») are the Union's cases, never Strasbourg's.
  if (!court && (EU_COURT.test(text) || /^\s*commissione(?![\p{L}\p{N}])/iu.test(text))) return false;
  const rest = (court ? text.slice(court[0].length) : text).replace(EDU_DATE, ' ').replace(/^[\s,.;:]+/, '');
  return EDU_CASE_NAME.test(rest);
}

/** A read made on the trimmed input, as offsets of the input before the trim. */
function shifted(read: DecisionCitationRead, lead: number): DecisionCitationRead {
  return lead === 0
    ? read
    : { ...read, headEnd: read.headEnd + lead, words: read.words.map(([a, b]) => [a + lead, b + lead] as const) };
}


/**
 * Whether the words name a court and nothing a topic would search: the court's name alone, or with the pieces of an
 * unfinished citation («corte costituzionale», «consiglio di stato», «sent n. 42 corte cost.»). The palette then asks for
 * the number and the year instead of searching the words as a topic (the owners' walkthrough, 12 December 2026: the
 * court's name alone «la prende come tema»). Words around the court that are not a citation's («ricorso al tar») are not.
 */
export function namesCourtOnly(input: string): boolean {
  const text = input.trim().slice(0, MAX_SCANNED);
  COURT_ANYWHERE.lastIndex = 0;
  const head = COURT_ANYWHERE.exec(text);
  if (!head) return false;
  const rest = `${text.slice(0, head.index)} ${text.slice(head.index + head[0].length)}`;
  return citationPiecesOnly(rest);
}
