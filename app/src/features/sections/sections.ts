import { Briefcase, FlaskConical, GraduationCap, Users, type LucideIcon } from 'lucide-react';
import { PAGE_CODE } from '../../pageCode';
import { shownOn, type Surface } from '../../config/surfaces';

/** The four sections over the common core, Corpus (D-076; spec 2026-10-18-sections-switcher). */
export type SectionId = 'opus' | 'gymnasium' | 'academia' | 'forum';

export interface Section {
  id: SectionId;
  /** The visible name, «Learn» (D-137, D-157). */
  name: string;
  /** The line under the name in the switcher (S3). */
  line: string;
  icon: LucideIcon;
  /** Where choosing the section leads (S4). */
  home: string;
  /** The name of that page, in the split button's «Vai a Gymnasium: Oggi» (S6). */
  homeName: string;
}

export const SECTIONS: readonly Section[] = [
  { id: 'opus', name: 'Work', line: 'Pratiche di lavoro e strumenti per la professione', icon: Briefcase, home: '/work/scadenziario', homeName: 'Agenda' },
  { id: 'gymnasium', name: 'Learn', line: 'Schede, ripasso, esami e concorsi', icon: GraduationCap, home: '/learn/ripasso', homeName: 'Oggi' },
  { id: 'academia', name: 'Labs', line: 'Grafo, feedback e validazione', icon: FlaskConical, home: '/labs', homeName: 'Assistente' },
  { id: 'forum', name: 'Forum', line: 'Dossier pubblici e community', icon: Users, home: '/forum', homeName: 'Dossier pubblici' },
];

/** Work in the desktop app, which opens on its practices (G-789, Guglielmo 14/12: «Pratiche»). */
const APP_WORK_SECTION: Section = { ...SECTIONS[0], home: '/pratiche', homeName: 'Pratiche' };

/**
 * The sections as a surface shows them (`config/surfaces.ts`), in the tabs' order. The desktop app is Work alone (G-788,
 * Guglielmo 14/12): no switcher, Learn and the Forum are links to the browser at the bar's foot. The web has no Work: its
 * sections are the Forum and Learn (T200, Guglielmo 16/12: the search «in un posto unico che non occupi spazio», to
 * «valorizzare learn e forum»), with Labs for a development account; the search is the top bar's field and ⌘K, on every
 * page, not a section.
 */
export function sectionsOn(surface: Surface): readonly Section[] {
  if (surface === 'app') return [APP_WORK_SECTION];
  return tabOrderOn(surface).map((id) => SECTIONS.find((section) => section.id === id)!);
}

/** The section a surface is in when the one kept is not there (the web's «Ricerca» of before T200): its first. */
export function firstSectionOn(surface: Surface): SectionId {
  return sectionsOn(surface)[0].id;
}

/** The first page of a surface: the app's practices (G-789), the web's search. The logo leads there. */
export function homeOn(surface: Surface): string {
  return surface === 'app' ? APP_WORK_SECTION.home : '/';
}

/**
 * The tabs' order (LC21's prototype: Work, Learn, Forum, Labs). On the web, the community's space (G-775): the Forum and
 * Learn, then Labs; no Work and, since T200, no «Ricerca» tab either.
 */
export function tabOrderOn(surface: Surface): readonly SectionId[] {
  return shownOn('agenda', surface) ? ['opus', 'gymnasium', 'forum', 'academia'] : ['forum', 'gymnasium', 'academia'];
}

/**
 * The sections' phrases (the owner's, 19 October 2026); the one place to change them. Since L-37 (the owner, 22 October
 * 2026) a section page's title is the page's name — «Oggi», «Progressi», «Community» — with the section's name over it,
 * small (`sectionKicker`, drawn by `PageFrame`'s `kicker`). Until 15 November 2026 the phrase followed the name there.
 */
export const SECTION_PHRASES = {
  gymnasium: 'la tua palestra giuridica',
  opus: 'la tua officina giuridica',
  forum: 'il luogo del dibattito giuridico',
  // Bill and the owner's choice for S7b, 22 October 2026.
  academia: 'il laboratorio del diritto',
} as const satisfies Partial<Record<SectionId, string>>;

/** A section with a phrase. */
export type PhrasedSection = keyof typeof SECTION_PHRASES;

/**
 * The line over a section page's title (L-37): the section's name, «Work». On a phone, where the switcher sits in the
 * drawer, it says where the reader is. The phrase no longer follows it (anti-slop review, 15 November 2026: a motto over
 * every title of a working tool, R-09 and R-37); the phrases stay above, for the pages that present the sections.
 */
export function sectionKicker(id: PhrasedSection): string {
  return SECTIONS.find((section) => section.id === id)?.name ?? id;
}

/**
 * The line over a page of any section, or nothing for a section with no phrase yet (a new one): its pages pass their
 * `kicker` all the same, and the line appears as soon as its phrase is written above.
 */
export function kickerOf(id: SectionId): string | null {
  return id in SECTION_PHRASES ? sectionKicker(id as PhrasedSection) : null;
}

/**
 * The code of a section's home where it is loaded on demand (`App.tsx`'s `lazy` routes): fetched when the switcher
 * opens, so the change (T1) finds the page there instead of fading into «Caricamento…». The same modules as the
 * routes', so the same files.
 */
export const SECTION_HOME_CODE: Partial<Record<SectionId, () => Promise<unknown>>> = {
  opus: PAGE_CODE.opus,
  forum: PAGE_CODE.forum,
  gymnasium: PAGE_CODE.learn,
  academia: () => import('../../pages/MerltHubPage'),
};

/** The split button's left part (S6): «Vai a Learn: Oggi», «Vai a Labs: Assistente». */
export const goToLabel = (section: Section) => `Vai a ${section.name}: ${section.homeName}`;

const under = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`);

/** The section a page belongs to, or null for a Corpus page, which keeps the last section (S1). */
export function sectionForPath(pathname: string): SectionId | null {
  if (under(pathname, '/work')) return 'opus';
  if (under(pathname, '/learn')) return 'gymnasium';
  if (under(pathname, '/forum')) return 'forum';
  if (under(pathname, '/labs')) return 'academia';
  return null;
}
