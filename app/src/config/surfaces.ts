/**
 * Where each function of LexCraft lives: the web online, the desktop app, or both (G-775, «una funzione per ciascuno»).
 * The one table: the router (`SurfaceGate` in the layout), the sidebar, ⌘K and the pages read it, and a new function
 * enters here first. `surfaces.test.ts` and the sidebar's test refuse a function drawn where this table says it is not.
 *
 * Which surface a page is on is the local server's answer (`useSurface`, over `/local/online`, G-612 §6, G-677): the
 * same signal that already says the app's «online section». The server stays the real barrier: a route the app's
 * local server does not serve answers 503 `online_section`, and the web's own API never serves Work's.
 */

export type Surface = 'web' | 'app';

/**
 * How a function is present on a surface:
 * - `full`: it works there;
 * - `read`: it is read there, and written on the other surface (the community's discussions in the app);
 * - `note`: its place says, quietly, that it lives on the other surface (or that it is coming) — no feature;
 * - `absent`: no entry anywhere and its addresses lead to the search.
 */
export type Presence = 'full' | 'read' | 'note' | 'absent';

/** Which view of a function a surface draws, where the two differ (Ricerca: the community's, the lawyer's own). */
export type View = 'community' | 'personal';

export interface FeatureRow {
  /** The function's name, as a reader says it. */
  name: string;
  web: Presence;
  app: Presence;
  /** The view each surface draws, where it matters. */
  view?: Partial<Record<Surface, View>>;
  /**
   * The addresses that belong to it, as prefixes (`/work/quadro` takes `/work/quadro/…`); the most specific wins, so a
   * function may sit under another's prefix. A function that lives inside another's page has none.
   */
  paths: readonly string[];
  /** Where its addresses lead on a surface where it is `absent`: the search by default. */
  absentTo?: string;
}

export const FEATURES = {
  search: {
    name: 'Ricerca',
    web: 'full',
    app: 'full',
    paths: ['/', '/sentenze', '/rassegne', '/considerando', '/provvedimenti'],
  },
  /** The norms read without signing in (G-774), outside the signed-in layout: the web's. */
  publicSearch: { name: 'Norme senza accesso', web: 'full', app: 'absent', paths: ['/norme'] },
  history: { name: 'Cronologia', web: 'full', app: 'full', paths: ['/history'] },
  /** One's own notes and highlights found by words, in ⌘K and in the Cronologia: the app's are read on this computer. */
  ownNotes: { name: 'Le tue note', web: 'full', app: 'full', paths: [] },
  bookmarks: { name: 'Segnalibri', web: 'full', app: 'full', paths: ['/segnalibri'] },
  /** The list of dossiers: a practice's (di lavoro) and a topic studied's (di studio), one page. */
  dossiers: { name: 'Elenco delle pratiche', web: 'full', app: 'full', paths: ['/pratiche'] },
  /**
   * The dossiers di lavoro (a practice, a client's data), inside the dossiers' page: the app's alone (G-775), so a
   * client's data never sits on the web.
   */
  practices: { name: 'Pratiche', web: 'absent', app: 'full', paths: [] },
  /** The dossiers di studio, inside the same page (Learn's «Dossier di studio»): the web's, as Learn (G-776). */
  studyDossiers: { name: 'Dossier di studio', web: 'full', app: 'absent', paths: [] },
  /** Work's planner: the Agenda and its views, the tasks' bin. The app's (G-775). */
  agenda: { name: 'Agenda', web: 'absent', app: 'full', paths: ['/work'] },
  /** Work's gestionale (Pietra 2): the core answers `/api/work/*` on the app's local server only. */
  gestionale: {
    name: 'Gestionale di Work',
    web: 'absent',
    app: 'full',
    paths: ['/work/quadro', '/work/registro', '/work/depositi', '/work/rubrica', '/work/contabilita'],
  },
  /** The Agenda's month: Work's events, which only the app's local server has. */
  agendaMonth: { name: 'Mese dell’Agenda', web: 'absent', app: 'full', paths: ['/work/mese'] },
  /** Announced, «in arrivo» (D-324): the app's when it comes. */
  pseudonymiser: { name: 'Pseudonimizzatore', web: 'absent', app: 'note', paths: ['/work/pseudonimizzatore'] },
  practiceGraph: { name: 'Grafo delle pratiche', web: 'absent', app: 'note', paths: ['/work/grafo-pratiche'] },
  /** Acts are uploaded, often a client's: the app's (G-775). */
  documents: { name: 'Documenti', web: 'absent', app: 'full', paths: ['/documents'] },
  documentAnalysis: { name: 'Analizza documento', web: 'absent', app: 'full', paths: ['/documents/analizza'] },
  /** Learn: the web's alone (G-776); in the app its pages say it is used on the web. */
  learn: { name: 'Learn', web: 'full', app: 'note', paths: ['/learn'] },
  /** Learn's own to-do list (LC130), with Learn on the web. */
  learnTasks: { name: 'Attività di Learn', web: 'full', app: 'absent', paths: ['/learn/attivita'], absentTo: '/learn/ripasso' },
  /** The Forum's public dossiers: the app says they are read on the web. */
  forum: { name: 'Dossier pubblici', web: 'full', app: 'note', paths: ['/forum'] },
  /** The Forum's to-do list, with the Forum on the web: the app's bar has no Forum section (G-788), so no entry leads to it. */
  forumTasks: { name: 'Attività del Forum', web: 'full', app: 'absent', paths: ['/forum/attivita'], absentTo: '/forum' },
  community: { name: 'Community', web: 'full', app: 'note', paths: ['/forum/community'] },
  moderation: { name: 'Moderazione', web: 'full', app: 'note', paths: ['/forum/moderazione'] },
  /** The Forum's profiles: read in the app, written on the web. */
  forumProfiles: { name: 'Profili del Forum', web: 'full', app: 'read', paths: ['/forum/profilo', '/forum/profili'] },
  /** The glosse and the discussion under a norm, inside the reader: in the app too, with the account connected and
   *  the permission given once (G-850); an app that does not offer it reads them (`useAppPublishing`). */
  glosse: { name: 'Glosse', web: 'full', app: 'full', paths: [] },
  /** MERL-T's pages (development mode): the web's. The app has no entry to them (G-788) and its local server no MERL-T. */
  labs: { name: 'Labs', web: 'full', app: 'absent', paths: ['/labs'] },
  /** Two tabs, LexCraft (web) and LexCraft (app) (T170): each surface opens its own, the app's works in the app. */
  connectAiApp: { name: 'Collega la tua IA', web: 'full', app: 'full', paths: ['/collega-app'] },
  /** «Scarica l’app» (T198): the casa, the user menu and the norms read without an account, on the web; never in the app. */
  downloadApp: { name: 'Scarica l’app', web: 'full', app: 'absent', paths: [] },
  /** «Esporta tutto» and «Importa tutto» (T207): Work's whole archive, in Impostazioni → Dati e privacy of the app. */
  archive: { name: 'Esporta e importa tutto', web: 'absent', app: 'full', paths: [] },
  /** «Cancella i dati di questo computer» (T201): the app's local data, from Impostazioni → Dati e privacy. */
  wipe: { name: 'Cancella i dati di questo computer', web: 'absent', app: 'full', paths: [] },
  /** «Cerca aggiornamenti», in Impostazioni → Informazioni: the app's, in a build that updates itself. */
  appUpdates: { name: 'Cerca aggiornamenti', web: 'absent', app: 'full', paths: [] },
  settings: { name: 'Impostazioni', web: 'full', app: 'full', paths: ['/impostazioni'] },
  admin: { name: 'Amministrazione', web: 'full', app: 'full', paths: ['/admin'] },
} as const satisfies Record<string, FeatureRow>;

export type FeatureId = keyof typeof FEATURES;

/** How a function is present on a surface. */
export function presenceOf(feature: FeatureId, surface: Surface): Presence {
  return FEATURES[feature][surface];
}

/** Whether a function has a place on a surface (an entry, a page, a note): everything but `absent`. */
export function shownOn(feature: FeatureId, surface: Surface): boolean {
  return presenceOf(feature, surface) !== 'absent';
}

const under = (pathname: string, root: string) =>
  root === '/' ? pathname === '/' : pathname === root || pathname.startsWith(`${root}/`);

/** The function an address belongs to, by its most specific prefix; undefined for one the table does not name. */
export function featureForPath(address: string): FeatureId | undefined {
  // An address may carry a query or an anchor: the function is its path's.
  const pathname = address.split(/[?#]/)[0];
  let best: { feature: FeatureId; length: number } | undefined;
  for (const [feature, row] of Object.entries(FEATURES) as [FeatureId, FeatureRow][]) {
    for (const root of row.paths) {
      if (under(pathname, root) && (!best || root.length > best.length)) best = { feature, length: root.length };
    }
  }
  return best?.feature;
}

/** Where an address of a function leads on a surface where it is absent. */
export function absentTarget(feature: FeatureId): string {
  return (FEATURES[feature] as FeatureRow).absentTo ?? '/';
}

/** Whether an address has a place on a surface: an address no function names is the router's (its 404). */
export function pathShownOn(pathname: string, surface: Surface): boolean {
  const feature = featureForPath(pathname);
  return feature === undefined || shownOn(feature, surface);
}

/**
 * Whether a kind of dossier has a place on a surface: a dossier di lavoro is a practice (`practices`), one di studio
 * Learn's (`studyDossiers`). A dossier with no kind is di lavoro, the cautious reading.
 */
export function dossierKindShownOn(kind: 'lavoro' | 'studio' | undefined, surface: Surface): boolean {
  return shownOn(kind === 'studio' ? 'studyDossiers' : 'practices', surface);
}
