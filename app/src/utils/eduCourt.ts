/**
 * The European Court of Human Rights in the source convention (core design
 * `docs/superpowers/specs/2026-12-12-ecthr-reader-design.md` §3.1–§3.2): a `sentenza` of the court
 * `corte_edu`, named by its first application's number and year and by the day of the judgment,
 * since one application can have a Chamber and a Grand Chamber judgment, or one on the merits and
 * one on just satisfaction. The server's twin is `apps/server/src/norms/eduCourt.ts`; both are
 * pinned to `conventions/sources/golden.json`, where the identity is decided (G-744) and the labels are `proposed`.
 */
import type { DecisionCourt } from '../types/decisions';

export type EduCourt = Extract<DecisionCourt, 'corte_edu'>;

export const EDU_COURT = 'corte_edu';
/** The year of the application: the first are of 1955. */
export const EDU_FIRST_YEAR = 1955;
export const EDU_COURT_NAME = 'Corte EDU';
export const EDU_COURT_FULL_NAME = "Corte europea dei diritti dell'uomo";

export const isEduCourt = (corte: unknown): corte is EduCourt => corte === EDU_COURT;

/** The formation as the reader names it: the Grand Chamber, a section, the plenary Court. */
export const EDU_SECTION = /^(?:grande|plenaria|I|II|III|IV|V)$/;

/** An application as the Court and the convention write it: «43517/09». */
export const EDU_APPLICATION = /^[1-9]\d{0,5}\/\d{2}$/;

/** «43517/09»: the application's number and the last two digits of its year. */
export function eduApplicationLabel(numero: number, anno: number): string {
  return `${numero}/${String(anno % 100).padStart(2, '0')}`;
}

/** «76» → 1976, «09» → 2009: the first applications are of 1955. */
export function eduApplicationYear(twoDigits: string): number {
  const yy = Number(twoDigits);
  return yy >= 55 ? 1900 + yy : 2000 + yy;
}

/** «2013-01-08» when the value is a real day written so; null otherwise. */
export function isoDay(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/** The day of a judgment of the application of year `anno`: a real day, not before that year nor after today. */
export function eduJudgmentDay(value: unknown, anno: number, now: Date = new Date()): string | null {
  const day = isoDay(value);
  if (!day || Number(day.slice(0, 4)) < anno) return null;
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return day <= today ? day : null;
}

/** «Grande Camera», «sez. II», «seduta plenaria»: the formation in a citation. */
export function eduSectionLabel(sezione: string | null | undefined): string | null {
  if (!sezione || !EDU_SECTION.test(sezione)) return null;
  if (sezione === 'grande') return 'Grande Camera';
  if (sezione === 'plenaria') return 'seduta plenaria';
  return `sez. ${sezione}`;
}

/** «Grande Camera», «Sez. II», «Seduta plenaria»: the formation in the identity line. */
export function eduSectionName(sezione: string | null | undefined): string | null {
  const label = eduSectionLabel(sezione);
  return label ? label.charAt(0).toUpperCase() + label.slice(1) : null;
}

/** The longest case name a label carries; a longer one is left out, never cut. */
export const EDU_NAME_MAX = 120;

/**
 * The case's name as a citation may carry it (core design §3.2, G-745), or null: «Torreggiani e altri c. Italia»,
 * «Bărbulescu c. Romania», «Scoppola c. Italia (n. 2)». Letters, digits, spaces and `. ' ’ - , & ( )` only, runs of
 * spaces made one, at most `EDU_NAME_MAX` characters, a «c.» between two words; a name that does not hold is left
 * out, not trimmed. The server's twin is `eduLabelName` (`apps/server/src/norms/eduCourt.ts`): the golden file pins
 * both. A label reaches an MCP client's confirmation dialog, so it may carry a plain name only.
 */
export function eduLabelName(parti: unknown): string | null {
  if (typeof parti !== 'string' || parti.length > 4 * EDU_NAME_MAX) return null;
  // a line break is no space: a name across lines is not a plain one
  if (/[\n\r\v\f\u0085\u2028\u2029]/u.test(parti)) return null;
  const name = parti.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (name.length === 0 || name.length > EDU_NAME_MAX) return null;
  if (!/^[\p{L}\p{M}\p{N} .'’&(),-]+$/u.test(name)) return null;
  return /^\S.* c\. \S/u.test(name) ? name : null;
}

/** The case name the reader gives, when it is one: short, with its «c.». Shown as text, never HTML. */
export function eduCaseName(parti: unknown): string | null {
  if (typeof parti !== 'string') return null;
  const name = parti.trim();
  return name.length > 0 && name.length <= 200 && /\sc\.\s/.test(name) ? name : null;
}

/** «ric. n. 43517/09», with « e altri» when the judgment joins other applications. */
export function eduApplicationPhrase(numero: number, anno: number, joined?: readonly string[] | null): string {
  const others = (joined ?? []).filter((a) => EDU_APPLICATION.test(a)).length > 1;
  return `ric. n. ${eduApplicationLabel(numero, anno)}${others ? ' e altri' : ''}`;
}

/**
 * The names a citation writes after «c.»: the States a judgment of the Court is given against (the
 * members of the Council of Europe, and the State that left it in 2022) and a few other names in
 * use. The core's twin is `CITED_NAMES` in `services/decisions/edu_states.py`: a case written with
 * no court is the Court's only when its respondent is one of these.
 */
export const EDU_STATE_NAMES: readonly string[] = [
  'Albania', 'Andorra', 'Armenia', 'Austria', 'Azerbaigian', 'Belgio', 'Bosnia-Erzegovina', 'Bulgaria', 'Croazia', 'Cipro',
  'Repubblica ceca', 'Danimarca', 'Estonia', 'Finlandia', 'Francia', 'Georgia', 'Germania', 'Grecia', 'Ungheria', 'Islanda',
  'Irlanda', 'Italia', 'Lettonia', 'Liechtenstein', 'Lituania', 'Lussemburgo', 'Malta', 'Repubblica di Moldova', 'Monaco',
  'Montenegro', 'Paesi Bassi', 'Macedonia del Nord', 'Norvegia', 'Polonia', 'Portogallo', 'Romania', 'Russia', 'San Marino',
  'Serbia', 'Slovacchia', 'Slovenia', 'Spagna', 'Svezia', 'Svizzera', 'Turchia', 'Ucraina', 'Regno Unito',
  'Moldova', 'Moldavia', 'Federazione russa', 'Bosnia ed Erzegovina', 'Cechia', 'Olanda',
];

/** The language of the text shown, in the page's words; null for a value the reader does not send. */
export function eduLanguageName(lingua: unknown): string | null {
  return lingua === 'en' ? 'inglese' : lingua === 'fr' ? 'francese' : null;
}
