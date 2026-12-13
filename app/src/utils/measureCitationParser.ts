/**
 * A measure of an authority as a lawyer writes it, read into the reference `/fetch_measure` takes
 * (core design 2026-12-12 §3). The twin of the Python API's `services/authorities/citation.py`, both
 * pinned to `conventions/sources/golden.json` (`measure_citations`): change the two together.
 *
 * The authority must be written by a name that is its alone: a bare «Garante» could be another
 * authority's, and is the privacy one only beside a «doc. web», which no other authority uses.
 * The words come from a user: every pattern is flat (no nested quantifier) and the text scanned is capped.
 */
import { expandTwoDigitYear } from './dateUtils';
import type { MeasureReference } from '../types/measures';

const MAX_SCANNED = 600;
/** How far from the start the authority's name may be written («provvedimento del Garante …»). */
const NAME_WITHIN = 90;
/** How far after a number its own date may begin («n. 112 del 30 marzo 2023», «n. 5 dell'8 maggio 2014»). */
const NEAR = 12;
const FIRST_YEAR = { garante_privacy: 1997, consob: 1974 } as const;
const MAX_DOCWEB = 99_999_999;
const REGISTER_NUMBER = /^[1-9]\d{0,3}$/;
const DELIBERA_NUMBER = /^[1-9]\d{0,5}$/;
const PROTOCOL_NUMBER = /^[A-Z0-9]{1,12}(?:\/[A-Z0-9]{1,12}){0,4}$/;

const GARANTE_NAME =
  /\bgarante\s+(?:(?:della|per\s+la)\s+)?privacy\b|\bgarante\s+per\s+la\s+protezione\s+dei\s+dati\b|\bgarante\s+(?:della\s+)?protezione\s+(?:dei\s+)?dati\b|\bg\.?p\.?d\.?p\b\.?/i;
const GARANTE_BARE = /\bgarante\b/i;
const CONSOB_NAME = /\bconsob\b|\bcommissione\s+nazionale\s+per\s+le\s+societ.\s+e\s+la\s+borsa\b/i;
/** What a citation of a measure opens with: the authority, a kind of measure, or a web document. */
const OPENING =
  /^\s*(?:garante\b|g\.?p\.?d\.?p\b|consob\b|commissione\s+nazionale\b|doc\.?\s*web\b|provv(?:edimento)?\b|ordinanza\b|parere\b|linee\s+guida\b|deliberazione\b|delib(?:era)?\b|comunic(?:azione)?\b|richiamo\b)/i;
const DOCWEB = /\[?\s*\bdoc\.?\s*web\s*(?:n\.?\s*)?(\d{1,9})\b\s*\]?/i;
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const DATE = new RegExp(
  `\\b(\\d{1,2})[°º]?\\s+(${MONTHS.join('|')})\\s+(\\d{4})\\b|(?<![\\d/.-])\\b(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{4})\\b(?![/.-]?\\d)`,
  'i',
);
const DELIBERA_WORD = /\bdelib(?:era)?\b\.?/i;
const COMUNICAZIONE_WORD = /\bcomunic(?:azione)?\b\.?/i;
const RICHIAMO_WORD = /\brichiamo\s+d(?:i\s+|['’]\s*)attenzione\b/i;
/** A communication's number as written after «n.»: letters, digits and slashes («13/25», «0117520», «DEM/6064293»). */
const PROTOCOL = /\bn(?:\.|°|um(?:ero)?\.?)\s*([A-Za-z0-9]{1,12}(?:\/[A-Za-z0-9]{1,12}){0,4})(?![A-Za-z0-9/])/i;
// The same two patterns as the decisions' parser (`decisionCitationParser.ts`): a number and its year.
const NUMBER_YEAR =
  /\bn(?:\.|um(?:ero)?\.?)?\s*(\d{1,6})\s*(?:\/(\d{4}|\d{2})(?![/.-]\d)|del\s+(?:(\d{4})|(\d{2})(?![\s/.-]*\d|\s+[a-zà-ù])))\b|(?<![\d/.-])\b(\d{1,6})\s*\/\s*(\d{4}|\d{2})(?![/.-]?\d)\b/i;
const NUMBER_ONLY = /\bn(?:\.|um(?:ero)?\.?)?\s*(\d{1,6})\b/i;

type Span = readonly [number, number];

/** `re.search(text, pos)`: the first match from `pos` on, the text before it still seen by a lookbehind and `\b`. */
function searchFrom(re: RegExp, text: string, pos = 0): RegExpExecArray | null {
  const global = new RegExp(re.source, 'gi');
  global.lastIndex = pos;
  return global.exec(text);
}

function* allMatches(re: RegExp, text: string): Generator<RegExpExecArray> {
  const global = new RegExp(re.source, 'gi');
  for (let found = global.exec(text); found; found = global.exec(text)) {
    yield found;
    if (found[0] === '') global.lastIndex++;
  }
}

/** The day a date names, ISO; null when the calendar has no such day. */
function dayOf(match: RegExpExecArray): string | null {
  const [day, month, year] = match[1]
    ? [Number(match[1]), MONTHS.indexOf(match[2].toLowerCase()) + 1, Number(match[3])]
    : [Number(match[4]), Number(match[5]), Number(match[6])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * The measure's own day: the first date written before its number, or right after it. A date written further
 * on is another act's and is not read. The flag says the measure's date was written and cannot be one.
 */
function ownDate(text: string, number: Span, autorita: keyof typeof FIRST_YEAR, today: string): { data: string | null; bad: boolean } {
  const [start, end] = number;
  for (const match of allMatches(DATE, text)) {
    if (match.index >= start && match.index - end > NEAR) break;
    const day = dayOf(match);
    if (day === null || !(`${FIRST_YEAR[autorita]}-01-01` <= day && day <= today)) return { data: null, bad: true };
    return { data: day, bad: false };
  }
  return { data: null, bad: false };
}

/** The first number of digits written from `pos` on, the year written with it, and where the two are. */
function digits(text: string, pos = 0): { numero: string; year: string | null; span: Span } | null {
  const pair = searchFrom(NUMBER_YEAR, text, pos);
  if (pair) {
    return {
      numero: pair[1] ?? pair[5],
      year: pair[2] ?? pair[3] ?? pair[4] ?? pair[6] ?? null,
      span: [pair.index, pair.index + pair[0].length],
    };
  }
  const only = searchFrom(NUMBER_ONLY, text, pos);
  return only ? { numero: only[1], year: null, span: [only.index, only.index + only[0].length] } : null;
}

/** The year written beside a number, when the authority existed in it; `bad` says the words cannot be read. */
function yearOf(raw: string | null, data: string | null, autorita: keyof typeof FIRST_YEAR, todayYear: number): { anno: number | null; bad: boolean } {
  if (raw === null) return { anno: null, bad: false };
  const anno = Number(expandTwoDigitYear(raw));
  if (anno < FIRST_YEAR[autorita] || anno > todayYear || (data !== null && Number(data.slice(0, 4)) !== anno)) return { anno: null, bad: true };
  return { anno, bad: false };
}

const asNumber = (raw: string) => String(Number(raw));

function garante(scanned: string, named: boolean, today: string): MeasureReference | null {
  const web = DOCWEB.exec(scanned);
  const docweb = web && Number(web[1]) >= 1 && Number(web[1]) <= MAX_DOCWEB ? Number(web[1]) : null;
  if (web && docweb === null) return null;
  // a bare «Garante» with no web document: it could be another authority
  if (!named && docweb === null) return null;
  const rest = scanned.replace(new RegExp(DOCWEB.source, 'gi'), (found) => ' '.repeat(found.length));
  const ref: MeasureReference = { autorita: 'garante_privacy' };
  const written = digits(rest);
  if (written) {
    const numero = asNumber(written.numero);
    if (!REGISTER_NUMBER.test(numero)) return null;
    const { data, bad: badDate } = ownDate(rest, written.span, 'garante_privacy', today);
    const { anno, bad: badYear } = yearOf(written.year, data, 'garante_privacy', Number(today.slice(0, 4)));
    if (badDate || badYear) return null;
    if (data !== null) Object.assign(ref, { numero, data });
    else if (anno !== null) Object.assign(ref, { numero, anno });
    // a number with no year: the register restarts each year
    else if (docweb === null) return null;
  }
  if (docweb !== null) ref.docweb = docweb;
  return Object.keys(ref).length > 1 ? ref : null;
}

function consob(scanned: string, today: string): MeasureReference | null {
  // the kind written first is the measure's: one written later is of an act it cites
  const kinds = ([['richiamo_attenzione', RICHIAMO_WORD], ['delibera', DELIBERA_WORD], ['comunicazione', COMUNICAZIONE_WORD]] as const)
    .flatMap(([tipo, pattern]) => {
      const found = searchFrom(pattern, scanned);
      return found ? [[found.index, tipo] as const] : [];
    });
  if (kinds.length === 0) return null;
  const [start, tipo] = kinds.reduce((first, next) => (next[0] < first[0] ? next : first));
  const ref: MeasureReference = { autorita: 'consob', tipo };
  let numero: string;
  let yearRaw: string | null;
  let span: Span;
  if (tipo === 'delibera') {
    const written = digits(scanned, start);
    if (!written) return null;
    numero = asNumber(written.numero);
    if (!DELIBERA_NUMBER.test(numero)) return null;
    yearRaw = written.year;
    span = written.span;
  } else {
    const protocol = searchFrom(PROTOCOL, scanned, start);
    numero = protocol ? protocol[1].toUpperCase() : '';
    if (!protocol || !PROTOCOL_NUMBER.test(numero) || !/\d/.test(numero)) return null;
    yearRaw = null;
    span = [protocol.index, protocol.index + protocol[0].length];
  }
  const { data, bad: badDate } = ownDate(scanned, span, 'consob', today);
  const { anno, bad: badYear } = yearOf(yearRaw, data, 'consob', Number(today.slice(0, 4)));
  if (badDate || badYear) return null;
  ref.numero = numero;
  if (data !== null) ref.data = data;
  else if (anno !== null) ref.anno = anno;
  return ref;
}

/** Today in Rome, as the sources date their acts: in UTC an act of today was refused between midnight and 1-2 a.m. */
function romeToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date());
}

/** The reference the words name, or null when they name no measure VisuaLex can read. `today` is an ISO day. */
export function parseMeasureCitation(text: string, today: string = romeToday()): MeasureReference | null {
  if (typeof text !== 'string') return null;
  // Every Unicode space as a plain one, as the Python reader does (Word's no-break spaces).
  const scanned = text.trim().slice(0, MAX_SCANNED).replace(/\s/g, ' ');
  if (!OPENING.test(scanned)) return null;
  const opening = scanned.slice(0, NAME_WITHIN);
  if (CONSOB_NAME.test(opening)) return consob(scanned, today);
  if (GARANTE_NAME.test(opening)) return garante(scanned, true, today);
  if (GARANTE_BARE.test(opening) || /^\s*doc\.?\s*web\b/i.test(scanned)) return garante(scanned, false, today);
  return null;
}
