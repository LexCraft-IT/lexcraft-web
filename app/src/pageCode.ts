/**
 * The pages loaded with their route (P1): their code is not in the chunk every page loads, sign-in included. Ricerca
 * and the sign-in page stay there. One place for the modules, so `App.tsx`'s `lazy` routes, the sidebar's entries and
 * the section switcher (`SECTION_HOME_CODE`) ask for the same files.
 */
export const PAGE_CODE = {
  dossier: () => import('./components/features/dossier/DossierPage'),
  history: () => import('./components/features/history/HistoryView'),
  bookmarks: () => import('./components/features/bookmarks/BookmarksPage'),
  forum: () => import('./components/features/bulletin/BulletinBoardPage'),
  community: () => import('./components/features/bulletin/ForumCommunityPage'),
  moderation: () => import('./components/features/bulletin/ForumModerationPage'),
  forumProfile: () => import('./components/features/bulletin/ForumProfilePage'),
  forumPublicProfile: () => import('./components/features/bulletin/ForumPublicProfilePage'),
  documents: () => import('./components/features/documents/DocumentsRoute'),
  rassegne: () => import('./components/features/rassegne/RassegneSearchPage'),
  rassegneVolumes: () => import('./components/features/rassegne/RassegneVolumesPage'),
  // «Prassi e autorità» and a measure's reading page, one wait.
  measures: () => import('./components/features/measures/MeasurePages'),
  credits: () => import('./pages/CreditsPage'),
  privacy: () => import('./pages/PrivacyPage'),
  connectAiApp: () => import('./features/connections/ConnectAiAppPage'),
  // Opus's frame and its views together: one wait, not two in a row.
  opus: () => Promise.all([import('./components/features/planner/OpusPage'), import('./components/features/planner/OpusViews')]),
  // Learn's home view («Oggi»); its frame, with the title, is in the first chunk (LC133).
  learn: () => import('./components/features/studia/ReviewHome'),
} as const;

const under = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`);

/** The code an address's page waits for, if it is loaded with its route. */
export function pageCodeFor(pathname: string): (() => Promise<unknown>) | null {
  if (under(pathname, '/pratiche')) return PAGE_CODE.dossier;
  if (under(pathname, '/history')) return PAGE_CODE.history;
  if (under(pathname, '/segnalibri')) return PAGE_CODE.bookmarks;
  if (under(pathname, '/forum/community')) return PAGE_CODE.community;
  if (under(pathname, '/forum/moderazione')) return PAGE_CODE.moderation;
  if (under(pathname, '/forum/profilo')) return PAGE_CODE.forumProfile;
  if (under(pathname, '/forum/profili')) return PAGE_CODE.forumPublicProfile;
  if (under(pathname, '/forum')) return PAGE_CODE.forum;
  if (under(pathname, '/documents')) return PAGE_CODE.documents;
  if (under(pathname, '/rassegne/volumi')) return PAGE_CODE.rassegneVolumes;
  if (under(pathname, '/rassegne')) return PAGE_CODE.rassegne;
  if (under(pathname, '/provvedimenti')) return PAGE_CODE.measures;
  if (under(pathname, '/crediti')) return PAGE_CODE.credits;
  if (under(pathname, '/privacy')) return PAGE_CODE.privacy;
  if (under(pathname, '/collega-app')) return PAGE_CODE.connectAiApp;
  if (under(pathname, '/work')) return PAGE_CODE.opus;
  // Learn's planner is Work's page (LC130).
  if (under(pathname, '/learn/attivita')) return PAGE_CODE.opus;
  if (under(pathname, '/learn')) return PAGE_CODE.learn;
  return null;
}

/**
 * Fetches a page's code ahead, when the way to it is pointed at or focused (a sidebar entry), so the click finds it
 * there. A failed fetch is the route's to report, when it is visited.
 */
export function preparePage(pathname: string): void {
  pageCodeFor(pathname)?.().catch(() => {});
}
