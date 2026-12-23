import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const account = vi.hoisted(() => ({ isAdmin: false, devMode: false, isValidator: false }));
const notices = vi.hoisted(() => ({ normaChanges: 0, pendingReports: undefined as number | undefined, community: undefined as number | undefined }));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', username: 'tester' }, isAdmin: account.isAdmin, devMode: account.devMode, isValidator: account.isValidator, logout: vi.fn() }),
}));
// The surface the page runs on (`useSurface` over this hook): the web, as under every test, unless a test says the app.
const surfaceAnswer = vi.hoisted(() => ({ inApp: false as boolean | undefined }));
vi.mock('../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => surfaceAnswer.inApp === true, useDesktopAppAnswer: () => surfaceAnswer.inApp, _resetInDesktopAppForTests: () => {} }));
// The local server's word on LexCraft online (`/local/online`), and the request to open a page in the browser: the
// foot of the app's bar draws Learn and the Forum only where an online origin is there (G-788).
const online = vi.hoisted(() => ({ getOnlineState: vi.fn(), openOnWeb: vi.fn(), requestOnlineSignIn: vi.fn(), signOutOnline: vi.fn() }));
vi.mock('../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/localOnline')>()),
  getOnlineState: online.getOnlineState,
  openOnWeb: online.openOnWeb,
  requestOnlineSignIn: online.requestOnlineSignIn,
  signOutOnline: online.signOutOnline,
}));
// The web bar's contents (T200) read their own services, here answering with nothing: no request leaves the test.
vi.mock('../../services/articleDiscussionService', () => ({ articleDiscussionService: { feed: vi.fn(async () => ({ data: [], pagination: { page: 1, limit: 5, total: 0, pages: 0 } })) } }));
vi.mock('../../services/studiaService', () => ({ studiaService: { progress: vi.fn(async () => ({ oggi: { dovute: 0 } })) } }));
vi.mock('../../services/corsiService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/corsiService')>()),
  corsiService: { list: vi.fn(async () => []) },
}));
vi.mock('../../hooks/useForumNotifications', () => ({
  useForumNotifications: () => ({ count: { total: 3, normaChanges: notices.normaChanges, pendingReports: notices.pendingReports, community: notices.community }, markRead: vi.fn(), refetch: vi.fn() }),
}));

import { Sidebar } from './Sidebar';
import { SIDEBAR_SMALL_TEXT, SIDEBAR_TOGGLE_TEXT } from './sidebarText';
import { appStore } from '../../store/useAppStore';
import { REPEAT_CLOSE, REPEAT_OPEN } from '../../lib/motion';
import { subscribeSearchField } from '../../utils/searchFieldControl';
import { sectionStore } from '../../features/sections/useSection';
import { _resetSidebarReadsForTests } from './sidebarReads';
import { plannerStore } from '../features/planner/plannerStore';
import { workStore } from '../features/work/workStore';
import * as workFx from '../features/work/__fixtures__';
import { pathShownOn } from '../../config/surfaces';
import type { SectionId } from '../../features/sections/sections';

/** Work's entries in the app (Luca 27-11: no «Atti» since LC53; no «Analizza documento» since Luca 28-11, it is on the Scrivania).
 *  «Pratiche» is the first (G-789, Guglielmo 14/12), then Ricerca and Agenda. The planner's other two views are tabs of Work's page. */
const OPUS_HREFS = ['/pratiche', '/documents', '/', '/work/scadenziario'];
/** The web's first section, where the one kept is not there (T200): the Forum's entries. */
const WEB_FORUM_HREFS = ['/forum/attivita/scadenziario', '/forum', '/forum/community'];
import type { ServiceHealthState } from '../../services/healthService';

/** `Layout`'s one probe of the services, handed to the sidebar (S1). */
const serviceHealth = {
  snapshot: {
    overall: 'online' as ServiceHealthState,
    services: [
      { name: 'Backend dati utente', state: 'online' as ServiceHealthState, latencyMs: 12 },
      { name: 'API normativa e fonti', state: 'degraded' as ServiceHealthState, latencyMs: 340, detail: 'Atti UE: non rispondono in questo momento. Le norme italiane funzionano.' },
    ],
    checkedAt: '',
  },
  refresh: vi.fn(() => Promise.resolve()),
};

/**
 * Every control in the sidebar is an icon. `label` reached the eye only: the
 * tooltip that carried it is `hidden md:block` and appears on hover, so it
 * never named the control for a screen reader or a keyboard user, and the
 * whole primary navigation announced as unnamed links and buttons.
 */
function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

const handlers = { toggleTheme: vi.fn(), closeMobile: vi.fn(), openSettings: vi.fn(), openKeyboardShortcuts: vi.fn() };

function renderSidebar(initialPath = '/', props: { theme?: string; isOpen?: boolean } = {}) {
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Where />
      <Sidebar theme={props.theme ?? 'light'} isOpen={props.isOpen ?? true} serviceHealth={serviceHealth} {...handlers} />
    </MemoryRouter>,
  );
}

function cleanupAndRender(path: string, before: () => void) {
  cleanup();
  before();
  renderSidebar(path);
}

const openUserMenu = () => fireEvent.click(screen.getByRole('button', { name: /Menu utente/ }));

beforeEach(() => {
  _resetSidebarReadsForTests();
  // Work's entries are the app's (G-775): the tests of Work's bar run there; the tests of the sections, the switcher and
  // the tabs, which the app has not (G-788), say the web.
  surfaceAnswer.inApp = true;
  // The app's online origin, by default none: the foot of the bar draws no link to the browser unless a test says it is there.
  online.getOnlineState.mockReset().mockResolvedValue(null);
  online.openOnWeb.mockReset().mockResolvedValue(undefined);
  // The web's answer, known: the sidebar's gate must not send a real request that fails after the test has ended.
  workStore.setState({ gate: { state: 'absent' } });
  // No count of tasks left by a test before.
  plannerStore.setState({ todayCount: null });
  account.isAdmin = false;
  account.devMode = false;
  account.isValidator = false;
  sectionStore.setState({ section: 'opus' });
  notices.normaChanges = 0;
  notices.pendingReports = undefined;
  notices.community = undefined;
  serviceHealth.snapshot.overall = 'online';
  serviceHealth.refresh.mockClear();
  Object.values(handlers).forEach((fn) => fn.mockClear());
});

describe('Sidebar — accessible names', () => {
  it('names every link', () => {
    // The Forum's entries are the web's: the app is Work alone (G-788).
    surfaceAnswer.inApp = false;
    renderSidebar('/forum');
    for (const name of [/Attività/, /Dossier/, /Community/]) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
    // «Ambienti» went into the Forum (spec 2026-10-13-environments-into-forum, D13).
    expect(screen.queryByRole('link', { name: /Ambienti/ })).toBeNull();
  });

  it('has no «Ricerca Veloce» and no «Sentenze»: «Ricerca» leads to the field, ⌘K opens the palette', () => {
    renderSidebar('/forum');
    expect(screen.queryByRole('button', { name: /Ricerca Veloce/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Ricerca Veloce/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Sentenze/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Sentenze/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ricerca' })).toHaveAttribute('href', '/');
  });

  // T200 (Guglielmo 16/12: the search «in un posto unico che non occupi spazio»): on the web the search is the top bar's
  // field and ⌘K, on every page; the bar has neither its «Ricerca ⌘K» entry nor a «Ricerca» tab.
  it('has no «Ricerca» on the web, in any section, nor among the tabs', () => {
    surfaceAnswer.inApp = false;
    for (const [path, section] of [['/forum', 'forum'], ['/learn/ripasso', 'gymnasium'], ['/', 'forum'], ['/', 'gymnasium']] as const) {
      sectionStore.setState({ section });
      for (const layout of ['wide', 'rail', 'drawer'] as const) {
        const { unmount } = render(
          <MemoryRouter initialEntries={[path]}>
            <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
          </MemoryRouter>,
        );
        expect(screen.queryByRole('link', { name: /Ricerca/ }), `${path} ${layout}`).toBeNull();
        expect(screen.queryByRole('button', { name: /Ricerca/ }), `${path} ${layout}`).toBeNull();
        expect(document.getElementById('tour-nav-search'), `${path} ${layout}`).toBeNull();
        unmount();
      }
    }
  });

  it('draws no mark for the quick norms under «Ricerca» (M1: an orange dash that said nothing)', () => {
    appStore.setState({ quickNorms: [{ id: 'q1' } as never] });
    renderSidebar();
    expect(screen.queryByTitle(/preferiti/)).toBeNull();
    appStore.setState({ quickNorms: [] });
  });

  it('«Ricerca» goes to the search page with the cursor in its field, no window over it (the owner, D1)', () => {
    const field = vi.fn();
    const unsubscribe = subscribeSearchField(field);
    renderSidebar('/forum');
    fireEvent.click(screen.getByRole('link', { name: 'Ricerca' }));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
    expect(field).toHaveBeenCalledWith({ focus: true });
    expect(appStore.getState().commandPaletteOpen).toBe(false);
    unsubscribe();
  });

  it('gives «Ricerca» the id the tours point at', () => {
    renderSidebar('/forum');
    expect(document.getElementById('tour-nav-search')).toBe(screen.getByRole('link', { name: 'Ricerca' }));
    expect(document.getElementById('tour-quick-search')).toBeNull();
  });

  it('folds the notification count into the link name', () => {
    surfaceAnswer.inApp = false;
    renderSidebar('/forum');
    // A badge announced on its own says "3" without saying 3 of what.
    expect(screen.getByRole('link', { name: /Dossier pubblici, 3 notifiche/ })).toBeInTheDocument();
  });

  it('has the section switcher and the user menu as its only buttons on the web, with no system buttons beside them', () => {
    surfaceAnswer.inApp = false;
    renderSidebar();
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Sezione: Forum, cambia sezione',
      'Menu utente',
    ]);
  });

  it('has the user menu as its only button in the app, which has no switcher (G-788)', () => {
    renderSidebar();
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Menu utente']);
  });

  it('leaves nothing unnamed', () => {
    renderSidebar();
    // The sweep is the actual lock: a control added later without a name fails
    // here even if nobody remembers to add a case above.
    for (const el of [...screen.getAllByRole('link'), ...screen.getAllByRole('button')]) {
      expect(el).toHaveAccessibleName();
    }
  });

  it('names every entry of the open user menu', () => {
    renderSidebar();
    openUserMenu();
    const entries = screen.getAllByRole('menuitem');
    // In the app (the default here) no «Esci»: the local profile never closes (T201).
    expect(entries.map((e) => e.textContent?.trim())).toEqual(['Impostazioni', 'Cronologia', 'Segnalibri', 'Crediti', 'Privacy', "Collega la tua IA", 'Tema scuro', 'Scorciatoie', 'Stato dei servizi: Servizi operativi']);
    for (const entry of entries) expect(entry).toHaveAccessibleName();
  });

  // T201 (Luca, 17/12): «Esci» in the app closed the local profile, and nothing led back into it.
  it('has «Esci» on the web only: in the app the local profile has no sign-out', () => {
    renderSidebar();
    openUserMenu();
    expect(screen.queryByRole('menuitem', { name: 'Esci' })).toBeNull();
    cleanupAndRender('/', () => { surfaceAnswer.inApp = false; });
    openUserMenu();
    expect(screen.getByRole('menuitem', { name: 'Esci' })).toBeInTheDocument();
  });

  it('says whether the user menu is open', () => {
    renderSidebar();
    expect(screen.getByRole('button', { name: /Menu utente/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});

// The entries' addresses: the logo's link home, over them, is not an entry.
const hrefs = () => screen.getAllByRole('link').filter((a) => a.getAttribute('aria-label') !== 'LexCraft').map((a) => a.getAttribute('href'));

describe('Sidebar — the entries of each section (sections spec S6)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('opens every section on its own Attività and its dossiers, Work with Ricerca too, with no Corpus block over them (Luca 27-11, T200)', () => {
    // Work in the app (G-775), where «Pratiche» comes first (G-789); Learn and the Forum on the web (G-776, G-788), with no
    // «Ricerca» since T200: the top bar's field is the search there.
    for (const [path, first, inApp] of [
      ['/', ['/pratiche', '/documents', '/'], true],
      ['/learn/ripasso', ['/learn/attivita/scadenziario', '/pratiche', '/learn/ripasso'], false],
      ['/forum', ['/forum/attivita/scadenziario', '/forum', '/forum/community'], false],
    ] as const) {
      surfaceAnswer.inApp = inApp;
      const { unmount } = render(
        <MemoryRouter initialEntries={[path]}>
          <Sidebar theme="light" isOpen serviceHealth={serviceHealth} {...handlers} />
        </MemoryRouter>,
      );
      expect(hrefs().slice(0, 3), path).toEqual(first);
      expect(screen.queryByRole('link', { name: /^Rassegne/ }), path).toBeNull();
      unmount();
    }
  });

  it('Work: exactly Pratiche, Ricerca, Agenda, in the app, «Pratiche» first (G-789); the app\'s tools are not on the web (Luca 28-11)', () => {
    renderSidebar('/');
    expect(hrefs()).toEqual(OPUS_HREFS);
    const opus = screen.getByRole('group', { name: 'Work' });
    const names = within(opus).getAllByRole('link').map((a) => a.getAttribute('aria-label'));
    expect(names).toEqual(['Pratiche', 'Documenti', 'Ricerca', 'Agenda']);
    expect(screen.queryByRole('link', { name: /Pseudonimizzatore|Grafo delle pratiche/ })).toBeNull();
    // Work's way to the search is its own «Ricerca», once.
    expect(screen.getAllByRole('link', { name: 'Ricerca' })).toHaveLength(1);
  });

  it('Work without Work (the gate absent, the web): «Agenda» for the tasks alone, and no entry of Work\'s own', () => {
    workStore.setState({ gate: { state: 'absent' } });
    renderSidebar('/work/prossimi');
    const opus = screen.getByRole('group', { name: 'Work' });
    const agenda = within(opus).getByRole('link', { name: 'Agenda' });
    expect(agenda).toHaveAttribute('href', '/work/scadenziario');
    // Lit on the week's tab too: the tasks' views are the Agenda's.
    expect(agenda).toHaveAttribute('aria-current', 'true');
    expect(screen.queryByRole('link', { name: 'Attività' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Quadro|Registro|Avvisi|Allarmi/ })).toBeNull();
  });

  it('Work with Work (the gate present, in the app): «Quadro» beside «Agenda»; the month and the settings are lit under their entries', () => {
    surfaceAnswer.inApp = true;
    workStore.setState({ gate: { state: 'present', status: workFx.status } });
    renderSidebar('/work/mese');
    expect(screen.getByRole('link', { name: 'Quadro' })).toHaveAttribute('href', '/work/quadro');
    expect(screen.getByRole('link', { name: 'Agenda' })).toHaveAttribute('aria-current', 'true');
    cleanup();
    renderSidebar('/work/registro');
    expect(screen.getByRole('link', { name: 'Quadro' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'Agenda' })).not.toHaveAttribute('aria-current');
  });

  it('Work: «Ricerca» leads to the search with the cursor in its field, and carries the id the tours point at', () => {
    const field = vi.fn();
    const unsubscribe = subscribeSearchField(field);
    renderSidebar('/pratiche');
    const corpus = screen.getByRole('link', { name: 'Ricerca' });
    expect(document.getElementById('tour-nav-search')).toBe(corpus);
    expect(document.getElementById('tour-nav-dossier')).toBe(screen.getByRole('link', { name: 'Pratiche' }));
    fireEvent.click(corpus);
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
    expect(field).toHaveBeenCalledWith({ focus: true });
    unsubscribe();
  });

  it.each(['wide', 'drawer'] as const)('Work: the bar writes and names the tasks\' entry «Agenda» (%s, LC130)', (layout) => {
    // The owner, 19 Nov 2026: «al posto di scadenze io scriverei in tutta l'app […] attività».
    render(
      <MemoryRouter initialEntries={['/work/scadenziario']}>
        <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
    const entry = screen.getByRole('link', { name: /^Agenda/ });
    expect(entry.getAttribute('href')).toBe('/work/scadenziario');
    expect(entry).toHaveTextContent(/Agenda/);
    expect(entry).not.toHaveTextContent(/Scadenz/);
  });

  it.each(['wide', 'drawer'] as const)('Learn: its own «Attività», with Work\'s icon and the «studio» tasks\' count (%s, LC130)', (layout) => {
    // Learn is the web's (G-776).
    surfaceAnswer.inApp = false;
    plannerStore.setState({ todayCount: { work: 3, learn: 2, forum: 0 } });
    try {
      render(
        <MemoryRouter initialEntries={['/learn/attivita/prossimi']}>
          <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
        </MemoryRouter>,
      );
      const entry = screen.getByRole('link', { name: 'Attività, 2 compiti per oggi o scaduti' });
      expect(entry.getAttribute('href')).toBe('/learn/attivita/scadenziario');
      // Active on every view of Learn's planner («page» on its own address, as Work's).
      expect(entry).toHaveAttribute('aria-current', 'true');
      expect(entry.querySelector('svg')?.getAttribute('class')).toMatch(/lucide-calendar-check/);
      // Work's count stays Work's.
      expect(screen.queryByText('3')).toBeNull();
    } finally {
      plannerStore.setState({ todayCount: null });
    }
  });

  it('No section has «Analizza documento»: it is on the Scrivania (Luca 28-11)', () => {
    for (const [path, inApp] of [['/', true], ['/learn/ripasso', false], ['/forum', false], ['/learn/ripasso', true]] as const) {
      surfaceAnswer.inApp = inApp;
      const { unmount } = render(
        <MemoryRouter initialEntries={[path]}>
          <Sidebar theme="light" isOpen layout="wide" serviceHealth={serviceHealth} {...handlers} />
        </MemoryRouter>,
      );
      expect(screen.queryByRole('link', { name: /Analizza documento/ }), `${path} (app: ${inApp})`).toBeNull();
      unmount();
    }
  });

  it('Work: no «Atti» entry since LC53 (the acts are the dossier\'s tab)', () => {
    render(
      <MemoryRouter initialEntries={['/work/scadenziario']}>
        <Sidebar theme="light" isOpen layout="wide" serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link', { name: 'Atti' })).toBeNull();
  });

  // LC27 (Luca, 15 Nov: «la mini colonnina … va tolta»): no sliding column in any layout; the active entry is its tile.
  it.each(['rail', 'wide'] as const)('marks the active entry with its tile alone, no column (%s)', (layout) => {
    render(
      <MemoryRouter initialEntries={['/work/scadenziario']}>
        <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
    const today = screen.getByRole('link', { name: 'Agenda' });
    expect(today).toHaveClass('bg-primary-50');
    expect(document.getElementById('tour-sidebar')!.querySelectorAll('svg.vlx-book')).toHaveLength(0);
  });

  // LC21: with words the active row is its tile alone; the sliding column is the rail's.
  it.each(['wide', 'drawer'] as const)('draws no column with words (%s): the active row is marked by its tile', (layout) => {
    render(
      <MemoryRouter initialEntries={['/work/scadenziario']}>
        <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
    const today = screen.getByRole('link', { name: 'Agenda' });
    expect(today).toHaveAttribute('aria-current', 'page');
    expect(today).toHaveClass('bg-primary-50');
    expect(document.getElementById('tour-sidebar')!.querySelectorAll('svg.vlx-book')).toHaveLength(0);
  });

  it('keeps «Agenda» lit on the planner\'s other views and the trash, «Ricerca» on the search tools, in Work', () => {
    for (const path of ['/work/prossimi', '/work/ingresso', '/work/cestino']) {
      renderSidebar(path);
      const today = screen.getByRole('link', { name: 'Agenda' });
      // Lit for a page of its own, not its address: «true», so a screen reader says «current page» once, on the tab (#448).
      expect(today, path).toHaveAttribute('aria-current', 'true');
      expect(today, path).toHaveClass('bg-primary-50');
      cleanup();
    }
    renderSidebar('/rassegne');
    expect(screen.getByRole('link', { name: 'Ricerca' })).toHaveAttribute('aria-current', 'true');
    cleanup();
    // `/documents/analizza` is the Scrivania's review of a document (Luca 28-11): «Ricerca» is lit there (the app's: the
    // web has no «Ricerca» since T200). `/documents` itself is the app's «Documenti», not a search.
    surfaceAnswer.inApp = true;
    renderSidebar('/documents/analizza');
    expect(screen.getByRole('link', { name: 'Ricerca' })).toHaveAttribute('aria-current', 'true');
    cleanup();
    renderSidebar('/documents');
    expect(screen.getByRole('link', { name: 'Ricerca' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Documenti' })).toHaveAttribute('aria-current', 'page');
    cleanup();
    surfaceAnswer.inApp = false;
    sectionStore.setState({ section: 'forum' });
    renderSidebar('/documents');
    expect(screen.queryByRole('link', { name: 'Documenti' })).toBeNull();
  });

  it('says «page» only on the entry\'s own address, «true» when it is lit for a page under it or of its own', () => {
    renderSidebar('/work/scadenziario');
    expect(screen.getByRole('link', { name: 'Agenda' })).toHaveAttribute('aria-current', 'page');
    cleanup();
    renderSidebar('/work/prossimi');
    expect(screen.getByRole('link', { name: 'Agenda' })).toHaveAttribute('aria-current', 'true');
    cleanup();
    // Learn is the web's (G-776, G-788).
    surfaceAnswer.inApp = false;
    sectionStore.setState({ section: 'gymnasium' });
    renderSidebar('/learn/schede/42');
    expect(screen.getByRole('link', { name: 'Le mie schede' })).toHaveAttribute('aria-current', 'true');
  });

  // Papiniano, #448 note 8: each entry was two Tab stops, the second (the icon's box, given `tabindex="0"` by
  // framer-motion's `whileTap`) with the browser's blue ring.
  it('is one Tab stop per entry, and one for the avatar: nothing focusable inside them', () => {
    for (const layout of ['wide', 'rail', 'drawer'] as const) {
      render(
        <MemoryRouter initialEntries={['/work/scadenziario']}>
          <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
        </MemoryRouter>,
      );
      const controls = [...screen.getAllByRole('link'), screen.getByRole('button', { name: /Menu utente/ })];
      for (const control of controls) {
        expect(control.querySelectorAll('[tabindex]:not([tabindex="-1"]), a, button'), control.getAttribute('aria-label') ?? '').toHaveLength(0);
      }
      cleanup();
    }
  });

  it('draws no lone rule over any section\'s entries: the Corpus block is gone (Luca 27-11)', () => {
    for (const [path, name, inApp] of [['/work/scadenziario', 'Work', true], ['/forum', 'Forum', false]] as const) {
      surfaceAnswer.inApp = inApp;
      renderSidebar(path);
      expect(screen.getByRole('group', { name }), path).not.toHaveClass('border-t');
      cleanup();
    }
  });

  it('writes «in arrivo» under no Work entry (the desktop app\'s tools are not on the web, Luca 28-11)', () => {
    render(
      <MemoryRouter initialEntries={['/work/scadenziario']}>
        <Sidebar theme="light" isOpen layout="wide" serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
    expect(within(document.getElementById('tour-sidebar')!).queryAllByText('in arrivo')).toHaveLength(0);
  });

  it('counts the overdue and today\'s tasks beside «Agenda», and says it in words (row 16)', () => {
    plannerStore.setState({ todayCount: { work: 3, learn: 0, forum: 0 } });
    try {
      renderSidebar('/work/scadenziario');
      const today = screen.getByRole('link', { name: 'Agenda, 3 compiti per oggi o scaduti' });
      expect(today).toHaveAttribute('aria-current', 'page');
      expect(today).toHaveTextContent('3');
      cleanupAndRender('/work/scadenziario', () => plannerStore.setState({ todayCount: { work: 0, learn: 0, forum: 0 } }));
      expect(screen.getByRole('link', { name: 'Agenda' })).not.toHaveTextContent(/\d/);
    } finally {
      plannerStore.setState({ todayCount: null });
    }
  });

  it('Gymnasium: Attività, «Dossier di studio», then Oggi and Progressi, «Contribuisci» Schede della comunità, Le mie schede and, for a validator only, «Da validare» (Gymnasium spec §4, Luca 27-11)', () => {
    // Learn is the web's (G-776).
    surfaceAnswer.inApp = false;
    renderSidebar('/learn/schede');
    expect(hrefs()).toEqual(['/learn/attivita/scadenziario', '/pratiche', '/learn/ripasso', '/learn/progressi', '/learn/comunita', '/learn/schede']);
    expect(screen.getByRole('link', { name: 'Le mie schede' })).toHaveAttribute('aria-current', 'page');
    // One group reads «Learn» (LC4: the section's, its first heading's entries straight inside it), «Contribuisci» within.
    const section = screen.getByRole('group', { name: 'Learn' });
    expect(within(section).getAllByRole('link').map((a) => a.getAttribute('aria-label'))).toEqual(['Attività', 'Dossier di studio', 'Oggi', 'Progressi', 'Schede della comunità', 'Le mie schede']);
    expect(section).toContainElement(screen.getByRole('group', { name: 'Contribuisci' }));
    cleanupAndRender('/learn/schede', () => { account.isValidator = true; });
    expect(hrefs()).toEqual(['/learn/attivita/scadenziario', '/pratiche', '/learn/ripasso', '/learn/progressi', '/learn/comunita', '/learn/schede', '/learn/valida']);
    const contribute = screen.getByRole('group', { name: 'Contribuisci' });
    expect(within(contribute).getAllByRole('link').map((a) => a.getAttribute('aria-label'))).toEqual(['Schede della comunità', 'Le mie schede', 'Da validare']);
    // The tours still find the dossiers.
    expect(document.getElementById('tour-nav-dossier')).toBe(screen.getByRole('link', { name: 'Dossier di studio' }));
  });

  it('keeps the section on a Corpus page after it', () => {
    // The web's: in the app the section is Work's alone (G-788).
    surfaceAnswer.inApp = false;
    sectionStore.setState({ section: 'gymnasium' });
    renderSidebar('/pratiche');
    expect(screen.getByRole('group', { name: 'Learn' })).toBeInTheDocument();
  });

  it('Forum: its own Attività, «Dossier pubblici» with its count, and «Community»; «Forum» is the group, written once', () => {
    // The Forum is the web's: the app opens it in the browser (G-788).
    surfaceAnswer.inApp = false;
    renderSidebar('/forum');
    expect(hrefs()).toEqual(['/forum/attivita/scadenziario', '/forum', '/forum/community']);
    const forum = screen.getByRole('group', { name: 'Forum' });
    expect(within(forum).getAllByRole('link').map((a) => a.getAttribute('aria-label'))).toEqual(['Attività', 'Dossier pubblici, 3 notifiche', 'Community']);
    expect(screen.queryByRole('link', { name: /^Forum/ })).toBeNull();
    expect(screen.getByRole('link', { name: /^Dossier pubblici/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Community' })).not.toHaveAttribute('aria-current');
  });

  it('Forum: the Community\'s notifications are counted on «Community», not on «Dossier pubblici»', () => {
    surfaceAnswer.inApp = false;
    notices.community = 2;
    renderSidebar('/forum');
    expect(screen.getByRole('link', { name: 'Dossier pubblici, 1 notifiche' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Community, 2 notifiche' })).toBeInTheDocument();
    notices.community = undefined;
  });

  it('Forum: «Moderazione» for whoever the server counts the reports for, with none waiting too', () => {
    surfaceAnswer.inApp = false;
    notices.pendingReports = 2;
    renderSidebar('/forum/moderazione');
    expect(screen.getByRole('link', { name: 'Moderazione, 2 contributi da decidere' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /^Dossier pubblici/ })).not.toHaveAttribute('aria-current');
    cleanupAndRender('/forum', () => { notices.pendingReports = 0; });
    expect(hrefs()).toEqual(['/forum/attivita/scadenziario', '/forum', '/forum/community', '/forum/moderazione']);
    notices.pendingReports = undefined;
  });

  it('marks only «Community» on its page: «Dossier pubblici» is active on its own address, not under it', () => {
    surfaceAnswer.inApp = false;
    renderSidebar('/forum/community');
    expect(screen.getByRole('group', { name: 'Forum' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Community' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /^Dossier pubblici/ })).not.toHaveAttribute('aria-current');
  });

  it('Academia: «Assistente» and «Grafo», with the development mode only (S12)', () => {
    // Labs is the web's: the app is Work alone (G-788).
    surfaceAnswer.inApp = false;
    account.devMode = true;
    renderSidebar('/labs');
    expect(hrefs()).toEqual(['/labs', '/labs/grafo']);
    // «Assistente» stays lit on the hub's own pages, not on the graph's (#448).
    for (const path of ['/labs/contribuisci', '/labs/valida']) {
      cleanupAndRender(path, () => { account.devMode = true; });
      expect(screen.getByRole('link', { name: 'Assistente' }), path).toHaveAttribute('aria-current', 'true');
    }
    cleanupAndRender('/labs/grafo', () => { account.devMode = true; });
    expect(screen.getByRole('link', { name: 'Assistente' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Grafo' })).toHaveAttribute('aria-current', 'page');
    // Without the mode the section is not offered: a stored Academia falls back to the web's first, the Forum (T200).
    cleanupAndRender('/', () => { account.devMode = false; sectionStore.setState({ section: 'academia' }); });
    expect(hrefs()).toEqual(WEB_FORUM_HREFS);
    expect(screen.queryByRole('link', { name: /^(Grafo|Assistente)$/ })).toBeNull();
  });

  it('Academia follows the MERL-T flags: only «Assistente» with the graph off, nothing with MERL-T off', () => {
    surfaceAnswer.inApp = false;
    account.devMode = true;
    vi.stubEnv('VITE_FEATURE_MERLT_GRAPH', 'false');
    renderSidebar('/labs');
    expect(hrefs()).toEqual(['/labs']);
    cleanupAndRender('/labs', () => vi.stubEnv('VITE_FEATURE_MERLT', 'false'));
    expect(hrefs()).toEqual([]);
  });

  it('offers no Gymnasium when VITE_FEATURE_STUDIA is off', () => {
    // On the web, where a stored section can still be chosen (G-788).
    surfaceAnswer.inApp = false;
    vi.stubEnv('VITE_FEATURE_STUDIA', 'false');
    sectionStore.setState({ section: 'gymnasium' });
    renderSidebar('/');
    expect(hrefs()).toEqual(WEB_FORUM_HREFS);
  });

  it("is the same list in the phone's copy, closed off-canvas or open (spec D8)", () => {
    renderSidebar('/', { isOpen: false });
    expect(hrefs()).toEqual(OPUS_HREFS);
    openUserMenu();
    expect(screen.getByRole('menuitem', { name: /Impostazioni/ })).toBeInTheDocument();
  });

  it("closes the phone's menu when a section is chosen", () => {
    // The switcher is the web's (G-788).
    surfaceAnswer.inApp = false;
    sectionStore.setState({ section: 'gymnasium' });
    renderSidebar('/');
    fireEvent.click(screen.getByRole('button', { name: /^Sezione:/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Forum/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/forum');
    expect(handlers.closeMobile).toHaveBeenCalled();
    expect(hrefs()).toEqual(WEB_FORUM_HREFS);
  });

  // Papiniano's pass on #457: from Work to Learn the column glided in from 41 px above. framer-motion's `LayoutGroup`
  // reads its `id` once, so every section shared the first one's and the columns of two sections were one shape.
  it('draws a new section\'s entries afresh, so its column appears in place instead of gliding from the old one', () => {
    surfaceAnswer.inApp = false;
    sectionStore.setState({ section: 'gymnasium' });
    renderSidebar('/');
    const work = screen.getByRole('group', { name: 'Learn' });
    fireEvent.click(screen.getByRole('button', { name: /^Sezione:/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Forum/ }));
    expect(screen.getByRole('group', { name: 'Forum' })).not.toBe(work);
    expect(work.isConnected).toBe(false);
  });

  it('draws the new section\'s entries at once, with no cascade (T1, LC129)', () => {
    // jsdom has no Web Animations: the spy records what moves (the menu's roll-up listens to its end).
    const animate = vi.fn(() => ({ cancel: vi.fn(), reverse: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    Element.prototype.animate = animate as unknown as typeof Element.prototype.animate;
    try {
      surfaceAnswer.inApp = false;
      renderSidebar('/');
      fireEvent.click(screen.getByRole('button', { name: /^Sezione:/ }));
      fireEvent.click(screen.getByRole('menuitemradio', { name: /Forum/ }));
      // The switcher's own menu moves (S6); nothing in the navigation does.
      const nav = document.getElementById('tour-sidebar')!;
      expect((animate.mock.contexts as HTMLElement[]).filter((el) => nav.contains(el))).toEqual([]);
      expect(screen.getByRole('link', { name: 'Community' })).toBeInTheDocument();
    } finally {
      delete (Element.prototype as Partial<Element>).animate;
    }
  });
});

describe('Sidebar — Cronologia in the user menu (the owner, 13 Oct 2026)', () => {
  it('is not in the navigation: it is an entry of the user menu, after Impostazioni, that opens the history', () => {
    renderSidebar('/pratiche');
    expect(screen.queryByRole('link', { name: /Cronologia/ })).toBeNull();
    openUserMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cronologia' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/history');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  // L-88: the saved norms that changed are listed on the Scrivania; their entry leads there, Cronologia counts nothing.
  it('counts the saved norms that changed on the avatar and on their own entry, which leads to the Scrivania', () => {
    notices.normaChanges = 2;
    renderSidebar('/pratiche');
    const avatar = screen.getByRole('button', { name: 'Menu utente, 2 norme salvate cambiate' });
    expect(within(avatar).getByText('2')).toBeInTheDocument();
    openUserMenu();
    const entry = screen.getByRole('menuitem', { name: 'Norme salvate aggiornate, 2 norme salvate cambiate' });
    expect(within(entry).getByText('2')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Cronologia' }).textContent?.trim()).toBe('Cronologia');
    fireEvent.click(entry);
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
  });

  it('says one norm in the singular', () => {
    notices.normaChanges = 1;
    renderSidebar();
    expect(screen.getByRole('button', { name: 'Menu utente, 1 norma salvata cambiata' })).toBeInTheDocument();
  });

  it('draws no count when nothing changed', () => {
    renderSidebar();
    const avatar = screen.getByRole('button', { name: 'Menu utente' });
    expect(avatar.textContent?.trim()).toBe('T');
    openUserMenu();
    expect(screen.getByRole('menuitem', { name: 'Cronologia' }).textContent?.trim()).toBe('Cronologia');
  });
});

describe('Sidebar — the user menu (spec D2)', () => {
  it("holds Impostazioni, Cronologia, «Collega la tua IA», «Crediti», «Privacy», the services' status, the theme, Scorciatoie (no «(?)»: the key still opens it) and Esci; «Pannello Admin» only for an admin", () => {
    surfaceAnswer.inApp = false; // «Esci» is the web's (T201)
    renderSidebar();
    openUserMenu();
    expect(screen.getByRole('menu', { name: 'Menu utente' })).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem').map((e) => e.textContent?.trim())).toEqual(['Impostazioni', 'Cronologia', 'Segnalibri', 'Crediti', 'Privacy', "Collega la tua IA", 'Scarica l’app', 'Tema scuro', 'Scorciatoie', 'Stato dei servizi: Servizi operativi', 'Esci']);
    expect(screen.queryByRole('menuitem', { name: /Pannello Admin/ })).toBeNull();
  });

  it('shows «Pannello Admin» to an admin, before Esci', () => {
    account.isAdmin = true;
    surfaceAnswer.inApp = false; // «Esci» is the web's (T201)
    renderSidebar();
    openUserMenu();
    const admin = screen.getByRole('menuitem', { name: /Pannello Admin/ });
    expect(admin.compareDocumentPosition(screen.getByRole('menuitem', { name: /Esci/ })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names the theme it would switch to', () => {
    renderSidebar('/', { theme: 'dark' });
    openUserMenu();
    expect(screen.getByRole('menuitem', { name: /Tema chiaro/ })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Tema scuro/ })).toBeNull();
  });

  it('opens Impostazioni and closes the menu (and the phone\'s menu)', () => {
    renderSidebar();
    openUserMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Impostazioni/ }));
    expect(handlers.openSettings).toHaveBeenCalledTimes(1);
    expect(handlers.closeMobile).toHaveBeenCalled();
    expect(screen.queryByRole('menuitem', { name: /Impostazioni/ })).toBeNull();
  });

  it("opens «Collega la tua IA» and closes the menu (and the phone's menu)", () => {
    renderSidebar();
    openUserMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Collega la tua IA/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/collega-app');
    expect(handlers.closeMobile).toHaveBeenCalled();
    expect(screen.queryByRole('menu', { name: 'Menu utente' })).toBeNull();
  });

  it('offers «Scarica l’app» on the web, opening lexcraft.it’s download section in a new tab; never in the app (T198)', async () => {
    renderSidebar();
    openUserMenu();
    expect(screen.queryByRole('menuitem', { name: 'Scarica l’app' })).toBeNull();
    cleanup();
    surfaceAnswer.inApp = false;
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderSidebar();
    openUserMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Scarica l’app' }));
    expect(open).toHaveBeenCalledWith('https://lexcraft.it/#scarica', '_blank', 'noopener,noreferrer');
    expect(screen.queryByRole('menu', { name: 'Menu utente' })).toBeNull();
    open.mockRestore();
  });

  it('opens «Crediti», the public page of the sources, and closes the menu (and the phone\'s menu)', () => {
    renderSidebar();
    openUserMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Crediti' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/crediti');
    expect(handlers.closeMobile).toHaveBeenCalled();
    expect(screen.queryByRole('menu', { name: 'Menu utente' })).toBeNull();
  });

  it('holds «Dicci cosa ti serve» in the user menu, after the services\' state (help, Luca 27-11), and opens it from there (LC92)', () => {
    const openFeedback = vi.fn();
    render(
      <MemoryRouter>
        <Sidebar theme="light" isOpen serviceHealth={serviceHealth} {...handlers} openFeedback={openFeedback} layout="drawer" />
      </MemoryRouter>,
    );
    openUserMenu();
    const names = screen.getAllByRole('menuitem').map((e) => e.textContent?.trim());
    expect(names.indexOf('Dicci cosa ti serve')).toBe(names.indexOf('Stato dei servizi: Servizi operativi') + 1);
    expect(names).not.toContain('Commenti');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Dicci cosa ti serve' }));
    expect(openFeedback).toHaveBeenCalledTimes(1);
    expect(handlers.closeMobile).toHaveBeenCalled();
    expect(screen.queryByRole('menu', { name: 'Menu utente' })).toBeNull();
  });

  // LC92: the bug beside «Impostazioni» at the bar's foot, in the drawer and in the wide bar.
  it.each(['drawer', 'wide'] as const)('draws the bug beside «Impostazioni» (%s) and opens «Dicci cosa ti serve» from it', (layout) => {
    const openFeedback = vi.fn();
    render(
      <MemoryRouter>
        <Sidebar theme="light" isOpen serviceHealth={serviceHealth} {...handlers} openFeedback={openFeedback} layout={layout} />
      </MemoryRouter>,
    );
    const bug = screen.getByRole('button', { name: 'Dicci cosa ti serve' });
    expect(bug).toHaveAttribute('title', 'Dicci cosa ti serve');
    expect(bug.parentElement).toBe(screen.getByRole('button', { name: 'Impostazioni' }).parentElement);
    fireEvent.click(bug);
    expect(openFeedback).toHaveBeenCalledTimes(1);
    expect(handlers.closeMobile).toHaveBeenCalled();
  });

  it('draws no bug without the handler (signed out)', () => {
    render(
      <MemoryRouter>
        <Sidebar theme="light" isOpen serviceHealth={serviceHealth} {...handlers} layout="drawer" />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('button', { name: 'Dicci cosa ti serve' })).toBeNull();
  });

  it('takes the closed drawer out of reach (inert), and only the drawer', () => {
    const { container, rerender } = render(
      <MemoryRouter>
        <Sidebar theme="light" isOpen={false} serviceHealth={serviceHealth} {...handlers} layout="drawer" />
      </MemoryRouter>,
    );
    expect(container.querySelector('aside')).toHaveAttribute('inert');
    rerender(
      <MemoryRouter>
        <Sidebar theme="light" isOpen serviceHealth={serviceHealth} {...handlers} layout="drawer" />
      </MemoryRouter>,
    );
    expect(container.querySelector('aside')).not.toHaveAttribute('inert');
    rerender(
      <MemoryRouter>
        <Sidebar theme="light" isOpen={false} serviceHealth={serviceHealth} {...handlers} layout="rail" />
      </MemoryRouter>,
    );
    expect(container.querySelector('aside')).not.toHaveAttribute('inert');
  });

  it('slides the phone\'s drawer as a repeated action: in on REPEAT_OPEN, out on REPEAT_CLOSE; the rail has no times of its own (LC133)', () => {
    const at = (isOpen: boolean, layout: 'drawer' | 'rail') => (
      <MemoryRouter>
        <Sidebar theme="light" isOpen={isOpen} serviceHealth={serviceHealth} {...handlers} layout={layout} />
      </MemoryRouter>
    );
    const { container, rerender } = render(at(false, 'drawer'));
    const aside = () => container.querySelector('aside')!;
    expect(aside().style.transitionDuration).toBe(`${REPEAT_CLOSE.duration}ms`);
    rerender(at(true, 'drawer'));
    expect(aside().style.transitionDuration).toBe(`${REPEAT_OPEN.duration}ms`);
    expect(aside().style.transitionTimingFunction).toBe(REPEAT_OPEN.easing);
    expect(aside().className).not.toMatch(/duration-\(--dur-scene\)/);
    rerender(at(true, 'rail'));
    expect(aside().style.transitionDuration).toBe('');
  });

  it('keeps «Dicci cosa ti serve» in the user menu from md too: the rail has no bug at its foot (LC92)', () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...original(query), matches: query === '(min-width: 768px)' })) as typeof window.matchMedia;
    try {
      render(
        <MemoryRouter>
          <Sidebar theme="light" isOpen serviceHealth={serviceHealth} {...handlers} openFeedback={vi.fn()} />
        </MemoryRouter>,
      );
      expect(screen.queryByRole('button', { name: 'Dicci cosa ti serve' })).toBeNull();
      openUserMenu();
      expect(screen.getByRole('menuitem', { name: 'Dicci cosa ti serve' })).toBeInTheDocument();
    } finally {
      window.matchMedia = original;
    }
  });

  it('opens the shortcuts', () => {
    renderSidebar();
    openUserMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Scorciatoie/ }));
    expect(handlers.openKeyboardShortcuts).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem', { name: /Scorciatoie/ })).toBeNull();
  });

  it('switches the theme', () => {
    renderSidebar();
    openUserMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Tema scuro/ }));
    expect(handlers.toggleTheme).toHaveBeenCalledTimes(1);
  });
});

// The services' status was a pill fixed at the bottom left, over the foot of the page on a phone (S1): it is an
// entry of the user menu, and a fault is a dot on the user button.
describe('Sidebar — the services\' status in the user menu (S1)', () => {
  const dot = () => document.querySelector('[data-service-health-dot]');

  it.each([
    ['online', 'Servizi operativi'],
    ['degraded', 'Alcune fonti non disponibili'],
    ['offline', 'Servizio non raggiungibile'],
    ['checking', 'Controllo servizi…'],
  ] as const)('writes the phrase of the state (%s), after Scorciatoie and before Esci (Luca 27-11)', (state, phrase) => {
    serviceHealth.snapshot.overall = state;
    surfaceAnswer.inApp = false; // «Esci» is the web's (T201)
    renderSidebar();
    openUserMenu();
    const entry = screen.getByRole('menuitem', { name: `Stato dei servizi: ${phrase}` });
    expect(entry).toHaveTextContent(phrase);
    const entries = screen.getAllByRole('menuitem');
    expect(entries.indexOf(entry)).toBe(entries.indexOf(screen.getByRole('menuitem', { name: 'Scorciatoie' })) + 1);
    expect(entries[entries.indexOf(entry) + 1]).toHaveTextContent('Esci');
  });

  it('opens inside the menu with a tap, the services and their latency, and «Ricontrolla» probes again with the menu open', () => {
    renderSidebar();
    openUserMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stato dei servizi: Servizi operativi' }));
    const list = within(screen.getByRole('menu', { name: 'Menu utente' })).getByRole('group', { name: 'Stato dei servizi' });
    expect(list).toHaveTextContent('Backend dati utenteOK · 12 ms');
    expect(list).toHaveTextContent('Atti UE: non rispondono in questo momento. Le norme italiane funzionano.');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Ricontrolla' }));
    expect(serviceHealth.refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('menu', { name: 'Menu utente' })).toBeInTheDocument();
    expect(handlers.closeMobile).not.toHaveBeenCalled();
  });

  it('is reached with the arrows, and so are its rows once open; Esc closes the menu, back to the avatar', () => {
    surfaceAnswer.inApp = false; // «Esci» is the web's (T201)
    renderSidebar();
    openUserMenu();
    const menu = screen.getByRole('menu');
    for (let i = 0; i < 9; i++) fireEvent.keyDown(menu, { key: 'ArrowDown' });
    const entry = screen.getByRole('menuitem', { name: 'Stato dei servizi: Servizi operativi' });
    expect(entry).toHaveFocus();
    // Enter on a focused button is its click: the focus stays on the entry.
    fireEvent.click(entry);
    expect(entry).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: /Backend dati utente/ })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Ricontrolla' })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Esci' })).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('button', { name: /Menu utente/ })).toHaveFocus();
  });

  it('opens folded every time', () => {
    renderSidebar();
    openUserMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stato dei servizi: Servizi operativi' }));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    openUserMenu();
    expect(screen.getByRole('menuitem', { name: 'Stato dei servizi: Servizi operativi' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: 'Stato dei servizi' })).toBeNull();
  });

  it.each(['rail', 'wide', 'drawer'] as const)('puts a dot on the user button (%s) when a source or a service is down, and says it in its name', (layout) => {
    const named = layout === 'rail' ? 'Menu utente' : 'Menu utente di tester';
    for (const [state, words] of [['degraded', 'alcune fonti non disponibili'], ['offline', 'servizio non raggiungibile']] as const) {
      cleanup();
      serviceHealth.snapshot.overall = state;
      render(<MemoryRouter><Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} /></MemoryRouter>);
      const button = screen.getByRole('button', { name: `${named}, ${words}` });
      expect(button).toContainElement(dot() as HTMLElement);
    }
    for (const state of ['online', 'checking'] as const) {
      cleanup();
      serviceHealth.snapshot.overall = state;
      render(<MemoryRouter><Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} /></MemoryRouter>);
      expect(screen.getByRole('button', { name: named })).toBeInTheDocument();
      expect(dot()).toBeNull();
    }
  });

  it('says the changed norms and the fault together, and keeps the dot clear of their count', () => {
    notices.normaChanges = 2;
    serviceHealth.snapshot.overall = 'degraded';
    renderSidebar();
    const button = screen.getByRole('button', { name: 'Menu utente, 2 norme salvate cambiate, alcune fonti non disponibili' });
    expect(within(button).getByText('2')).toBeInTheDocument();
    expect(dot()).toHaveClass('-bottom-0.5', '-right-0.5');
    expect(button.textContent?.trim()).toBe('T2');
  });

  it('lets the menu scroll rather than leave the top of a low window', () => {
    renderSidebar();
    const button = screen.getByRole('button', { name: /Menu utente/ });
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({ top: 300, bottom: 344, left: 10, right: 54 } as DOMRect);
    openUserMenu();
    const menu = screen.getByRole('menu', { name: 'Menu utente' });
    expect(menu).toHaveClass('overflow-y-auto');
    // The rail's menu is aligned to the avatar's foot.
    expect(menu.style.maxHeight).toBe('336px');
  });
});

describe('Sidebar — the user menu by keyboard', () => {
  const trigger = () => screen.getByRole('button', { name: /Menu utente/ });

  it('opens with ArrowDown on the first entry, and Enter on «Impostazioni» opens the settings', () => {
    renderSidebar();
    trigger().focus();
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: /Impostazioni/ })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: /Cronologia/ })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    expect(screen.getByRole('menuitem', { name: /Impostazioni/ })).toHaveFocus();
    // Enter on a focused button is its click.
    fireEvent.click(document.activeElement as HTMLElement);
    expect(handlers.openSettings).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it('opens on the last entry with ArrowUp, and the arrows wrap, Home and End jump', () => {
    surfaceAnswer.inApp = false; // «Esci» is the web's (T201)
    renderSidebar();
    trigger().focus();
    fireEvent.keyDown(trigger(), { key: 'ArrowUp' });
    expect(screen.getByRole('menuitem', { name: /Esci/ })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: /Impostazioni/ })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'End' });
    expect(screen.getByRole('menuitem', { name: /Esci/ })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Home' });
    expect(screen.getByRole('menuitem', { name: /Impostazioni/ })).toHaveFocus();
  });

  it('puts focus on the first entry when the button is clicked open', () => {
    renderSidebar();
    openUserMenu();
    expect(screen.getByRole('menuitem', { name: /Impostazioni/ })).toHaveFocus();
  });

  it('closes with Esc and gives focus back to the avatar', () => {
    renderSidebar();
    openUserMenu();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes with Tab, from the avatar on', () => {
    renderSidebar();
    openUserMenu();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Tab' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it('keeps its entries out of the tab order (the arrows move) and 44 px high on a phone', () => {
    renderSidebar();
    openUserMenu();
    for (const entry of screen.getAllByRole('menuitem')) {
      expect(entry).toHaveAttribute('tabindex', '-1');
      expect(entry).toHaveClass('min-h-[44px]', 'md:min-h-0');
    }
  });
});

/** jsdom has no `PointerEvent`: React's enter/leave come from `pointerover`/`pointerout`, given the pointer's kind. */
const MOUSE = 'mouse';
const TOUCH = 'touch';
function pointerOver(el: Element, kind: string) {
  const event = new MouseEvent('pointerover', { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: kind });
  fireEvent(el, event);
}
function pointerOut(el: Element, kind: string) {
  const event = new MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body });
  Object.defineProperty(event, 'pointerType', { value: kind });
  fireEvent(el, event);
}
const label = () => document.body.querySelector('[data-sidebar-tooltip]');

// 16 icons are 935 px tall: in a 706 px window the sidebar made the document scroll. The navigation is
// the part that scrolls, and because that overflow would clip a label hanging out of it, the labels are
// portalled to the body (gotcha 22). The geometry itself is for the browser pass.
describe('Sidebar — it fits a low window', () => {
  it('is never taller than its row on the desktop, and only the navigation scrolls', () => {
    renderSidebar();
    const aside = screen.getByRole('complementary');
    expect(aside).toHaveClass('lg:h-full');
    const nav = document.getElementById('tour-sidebar') as HTMLElement;
    expect(nav).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto');
    // A thin scrollbar, not a hidden one: a very low window shows there is more.
    expect(nav).toHaveClass('[scrollbar-width:thin]');
    expect(nav).not.toHaveClass('[scrollbar-width:none]');
    // The logo and the user menu keep their own height.
    expect(aside).not.toHaveClass('overflow-y-auto');
    expect(aside.querySelector('nav ~ div')).not.toHaveClass('overflow-y-auto');
  });

  it('draws a hover label outside the scrolling navigation and the aside, and removes it on leave', async () => {
    renderSidebar();
    const link = screen.getByRole('link', { name: 'Pratiche' });
    pointerOver(link, MOUSE);
    const tooltip = document.body.querySelector('[data-sidebar-tooltip]') as HTMLElement;
    expect(tooltip).toHaveTextContent('Pratiche');
    expect(document.getElementById('tour-sidebar')).not.toContainElement(tooltip);
    expect(screen.getByRole('complementary')).not.toContainElement(tooltip);
    expect(tooltip).toHaveClass('fixed', 'z-[1400]');
    pointerOut(link, MOUSE);
    await waitFor(() => expect(document.body.querySelector('[data-sidebar-tooltip]')).toBeNull());
  });
});

// A label that stays on screen after a tap, or over a dialog opened by the click, is worse than none.
describe.each([
  ['a link', () => screen.getByRole('link', { name: 'Pratiche' })],
])('Sidebar — when the label of %s shows', (_name, control) => {
  it('for a mouse pointer over it, not for a touch', () => {
    renderSidebar();
    pointerOver(control(), TOUCH);
    expect(label()).toBeNull();
    pointerOver(control(), MOUSE);
    expect(label()).not.toBeNull();
  });

  it('and not after a click, which has done its work', () => {
    renderSidebar();
    pointerOver(control(), MOUSE);
    expect(label()).not.toBeNull();
    fireEvent.click(control());
    return waitFor(() => expect(label()).toBeNull());
  });

  it('on keyboard focus (`:focus-visible` only), taken away by Esc and by blur', async () => {
    renderSidebar();
    // Only `:focus-visible` is answered; every other selector goes to the real `matches` (Testing Library's queries use it).
    const realMatches = Element.prototype.matches;
    let focusVisible = true;
    const matches = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? focusVisible : realMatches.call(this, selector);
    });
    fireEvent.focus(control());
    expect(label()).not.toBeNull();
    fireEvent.keyDown(control(), { key: 'Escape' });
    await waitFor(() => expect(label()).toBeNull());
    fireEvent.focus(control());
    expect(label()).not.toBeNull();
    fireEvent.blur(control());
    await waitFor(() => expect(label()).toBeNull());
    // A click focuses too, but not visibly.
    focusVisible = false;
    fireEvent.focus(control());
    expect(label()).toBeNull();
    matches.mockRestore();
  });

  it('and goes with a scroll of the navigation, or a resize of the window', async () => {
    renderSidebar();
    pointerOver(control(), MOUSE);
    fireEvent.scroll(document.getElementById('tour-sidebar') as HTMLElement);
    await waitFor(() => expect(label()).toBeNull());
    pointerOver(control(), MOUSE);
    expect(label()).not.toBeNull();
    fireEvent(window, new Event('resize'));
    await waitFor(() => expect(label()).toBeNull());
  });
});

// The rail showed icons alone; the owners asked for words (Gymnasium spec §4): from `xl` a bar with icon
// and word, on a phone a drawer of 44 px rows. The rail stays between `lg` and `xl`.
describe('Sidebar — the words', () => {
  function renderLayout(layout: 'rail' | 'wide' | 'drawer', path = '/', onToggleWide?: () => void) {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Where />
        <Sidebar theme="light" isOpen layout={layout} onToggleWide={onToggleWide} serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
  }

  it.each(['wide', 'drawer'] as const)('writes each entry beside its icon (%s), with the same names and ids', (layout) => {
    // The Forum and its tabs are the web's (G-788).
    surfaceAnswer.inApp = false;
    renderLayout(layout, '/forum');
    expect(screen.getByRole('link', { name: 'Attività' })).toHaveTextContent(/^Attività$/);
    // The count rides the name and sits at the end of the row.
    const forum = screen.getByRole('link', { name: 'Dossier pubblici, 3 notifiche' });
    expect(forum).toHaveTextContent(/^Dossier pubblici3$/);
    expect(screen.getByRole('link', { name: 'Community' })).toHaveTextContent(/^Community$/);
    // The sections are a row of tabs (LC21); the active one says it goes to its home (S6). No switcher menu.
    const tabs = screen.getByRole('group', { name: 'Sezioni' });
    expect(within(tabs).getAllByRole('button').map((b) => b.textContent)).toEqual(['Forum', 'Learn']);
    const current = within(tabs).getByRole('button', { name: 'Vai a Forum: Dossier pubblici' });
    expect(current).toHaveAttribute('aria-current', 'true');
    expect(within(tabs).getAllByRole('button').filter((b) => b.hasAttribute('aria-current'))).toEqual([current]);
    expect(screen.queryByRole('button', { name: 'Cambia sezione' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Sezione:/ })).toBeNull();
    // Rows of 36 px (44 in the drawer, a touch target), icons of 18.
    const community = screen.getByRole('link', { name: 'Community' });
    expect(community).toHaveClass(layout === 'drawer' ? 'h-11' : 'h-9');
    expect(community.querySelector('svg')).toHaveAttribute('width', '18');
    // The username is shown, so the name carries it (label in name).
    expect(screen.getByRole('button', { name: 'Menu utente di tester' })).toHaveTextContent('tester');
  });

  it('writes no section name over its entries (it is on the tab above), only the other headings, as «Contribuisci»', () => {
    renderLayout('wide', '/pratiche');
    expect(within(screen.getByRole('group', { name: 'Work' })).queryByText('Work')).toBeNull();
    cleanup();
    // Learn and the Forum are the web's (G-788).
    surfaceAnswer.inApp = false;
    renderLayout('wide', '/forum');
    expect(within(screen.getByRole('group', { name: 'Forum' })).queryByText('Forum')).toBeNull();
    cleanup();
    renderLayout('wide', '/learn/ripasso');
    expect(within(screen.getByRole('group', { name: 'Learn' })).queryByText('Learn')).toBeNull();
    expect(within(screen.getByRole('group', { name: 'Contribuisci' })).getByText('Contribuisci')).toHaveClass('uppercase', 'text-[11px]');
    cleanup();
    // The rail has no room for them.
    renderLayout('rail', '/learn/ripasso');
    expect(screen.queryByText('Learn')).toBeNull();
    expect(screen.getByRole('link', { name: 'Oggi' }).textContent).toBe('');
  });

  it('labels the Forum\'s two areas in the rail, on hover and on keyboard focus', () => {
    surfaceAnswer.inApp = false;
    renderLayout('rail', '/forum');
    const shared = screen.getByRole('link', { name: 'Dossier pubblici, 3 notifiche' });
    expect(shared.textContent).toBe('3');
    pointerOver(shared, MOUSE);
    expect(label()).toHaveTextContent('Dossier pubblici');
    cleanup();
    renderLayout('rail', '/forum');
    const realMatches = Element.prototype.matches;
    const matches = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? true : realMatches.call(this, selector);
    });
    fireEvent.focus(screen.getByRole('link', { name: 'Community' }));
    expect(label()).toHaveTextContent('Community');
    matches.mockRestore();
  });

  it('draws its 11 px texts, the headings and the shortcut, in the colour that keeps AA (theme.test.ts)', () => {
    surfaceAnswer.inApp = false;
    renderLayout('wide', '/learn/ripasso');
    expect(within(screen.getByRole('group', { name: 'Contribuisci' })).getByText('Contribuisci')).toHaveClass('text-[11px]', ...SIDEBAR_SMALL_TEXT.split(' '));
    // The shortcut rides Work's «Ricerca», in the app (the web has none since T200).
    cleanup();
    surfaceAnswer.inApp = true;
    renderLayout('wide', '/pratiche');
    const shortcut = screen.getByRole('link', { name: 'Ricerca' }).querySelector('kbd') as HTMLElement;
    expect(shortcut).toHaveClass('text-[11px]', ...SIDEBAR_SMALL_TEXT.split(' '));
  });

  it('offers Labs as a third tab in the development mode only, and a tab goes to its section\'s home', () => {
    surfaceAnswer.inApp = false;
    account.devMode = true;
    renderLayout('drawer', '/');
    const tabs = screen.getByRole('group', { name: 'Sezioni' });
    expect(within(tabs).getAllByRole('button').map((b) => b.textContent)).toEqual(['Forum', 'Learn', 'Labs']);
    expect(within(tabs).getByRole('button', { name: 'Vai a Forum: Dossier pubblici' })).toHaveAttribute('aria-current', 'true');
    // 44 px in the drawer, a touch target.
    expect(within(tabs).getByRole('button', { name: 'Labs' })).toHaveClass('h-11');
    fireEvent.click(within(tabs).getByRole('button', { name: 'Learn' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/learn/ripasso');
    expect(handlers.closeMobile).toHaveBeenCalled();
  });

  it('keeps the one switcher button in the rail, which four words would not fit', () => {
    surfaceAnswer.inApp = false;
    renderLayout('rail', '/forum');
    expect(screen.queryByRole('group', { name: 'Sezioni' })).toBeNull();
    expect(screen.getByRole('button', { name: /^Sezione: Forum, cambia sezione/ })).toBeInTheDocument();
  });

  it.each(['wide', 'drawer'] as const)('keeps «Impostazioni» in sight at the foot (%s), between the user button and «Riduci»; it opens the settings and closes the drawer', (layout) => {
    renderLayout(layout, '/', layout === 'wide' ? vi.fn() : undefined);
    const settings = screen.getByRole('button', { name: 'Impostazioni' });
    expect(settings).toHaveClass(layout === 'drawer' ? 'h-11' : 'h-9');
    const user = screen.getByRole('button', { name: 'Menu utente di tester' });
    expect(user.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    if (layout === 'wide') {
      const narrow = screen.getByRole('button', { name: 'Riduci la barra laterale' });
      expect(settings.compareDocumentPosition(narrow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    fireEvent.click(settings);
    expect(handlers.openSettings).toHaveBeenCalledTimes(1);
    expect(handlers.closeMobile).toHaveBeenCalled();
  });

  it('draws no «Impostazioni» button in the rail, which keeps it in the user menu', () => {
    renderLayout('rail');
    expect(screen.queryByRole('button', { name: 'Impostazioni' })).toBeNull();
  });

  it('shows no hover label where the word is written', () => {
    renderLayout('wide');
    pointerOver(screen.getByRole('link', { name: 'Pratiche' }), MOUSE);
    expect(label()).toBeNull();
  });

  it('shows the palette\'s shortcut beside Work\'s «Ricerca» in the app, as the keyboard writes it, not in the phone\'s drawer', () => {
    surfaceAnswer.inApp = true;
    renderLayout('wide', '/pratiche');
    // Read once when the module loads, from `navigator.platform`: «⌘K» on a Mac, «Ctrl K» elsewhere.
    expect(screen.getByRole('link', { name: 'Ricerca' })).toHaveTextContent(/^Ricerca(⌘K|Ctrl K)$/);
    cleanup();
    renderLayout('drawer', '/pratiche');
    expect(screen.getByRole('link', { name: 'Ricerca' })).toHaveTextContent(/^Ricerca$/);
  });

  it('gives the drawer rows of 44 px and a foot clear of the home indicator', () => {
    renderLayout('drawer');
    for (const link of within(screen.getByRole('navigation')).getAllByRole('link')) expect(link).toHaveClass('h-11', 'w-full');
    expect(screen.getByRole('complementary')).toHaveClass('w-[17rem]');
    expect(screen.getByRole('button', { name: 'Menu utente di tester' }).parentElement).toHaveClass('pb-[max(1rem,env(safe-area-inset-bottom))]');
  });

  it('opens the user menu over the wide button, not beside it', () => {
    renderLayout('drawer');
    const button = screen.getByRole('button', { name: 'Menu utente di tester' });
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({ top: 700, bottom: 744, left: 10, right: 262 } as DOMRect);
    openUserMenu();
    const menu = screen.getByRole('menu', { name: 'Menu utente' });
    expect(menu.style.left).toBe('10px');
    expect(menu.style.bottom).toBe(`${window.innerHeight - 700 + 8}px`);
  });

  it.each(['wide', 'drawer'] as const)('heads the bar with the LexCraft logo (%s), a link home and its first Tab stop (LC16)', (layout) => {
    // The web's logo leads to the search; the app's to its practices (G-789).
    surfaceAnswer.inApp = false;
    renderLayout(layout, '/forum');
    const home = screen.getAllByRole('link')[0];
    expect(home).toHaveAccessibleName('LexCraft');
    expect(home).toHaveAttribute('href', '/');
    // The wordmark, not the column alone; still unless the shell asks for its sweep.
    const logo = within(home).getByRole('img', { name: 'LexCraft' });
    expect(logo).toHaveClass('vlx-logo');
    expect(logo).not.toHaveClass('vlx-logo-sweep');
    // Its own row, over the switcher's (the tours still find the switcher).
    expect(home.compareDocumentPosition(document.getElementById('tour-section-switcher')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('in the rail keeps only the column, the same link, centred over the icons and still', () => {
    surfaceAnswer.inApp = false;
    renderLayout('rail', '/forum');
    const home = screen.getAllByRole('link')[0];
    expect(home).toHaveAccessibleName('LexCraft');
    expect(home).toHaveAttribute('href', '/');
    expect(home.querySelector('.vlx-logo')).toBeNull();
    expect(home.querySelector('.vlx-book')).not.toBeNull();
    expect(home.parentElement).toHaveClass('justify-center');
  });

  it('sweeps the logo when the shell says it is due, never in the rail', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Sidebar theme="light" isOpen layout="wide" logoSweep serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('img', { name: 'LexCraft' })).toHaveClass('vlx-logo-sweep');
    cleanup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Sidebar theme="light" isOpen layout="rail" logoSweep serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
    expect(document.querySelector('.vlx-logo-sweep')).toBeNull();
  });

  it('offers the toggle that narrows or widens the bar only when the layout gives one, never in the drawer', () => {
    const toggle = vi.fn();
    renderLayout('wide', '/', toggle);
    // In the entries' words' colour, never fainter (theme.test.ts measures it).
    expect(screen.getByRole('button', { name: 'Riduci la barra laterale' })).toHaveClass(...SIDEBAR_TOGGLE_TEXT.split(' '));
    fireEvent.click(screen.getByRole('button', { name: 'Riduci la barra laterale' }));
    expect(toggle).toHaveBeenCalledTimes(1);
    cleanup();
    renderLayout('rail', '/', toggle);
    const widen = screen.getByRole('button', { name: 'Allarga la barra laterale' });
    // In the rail it is an icon, labelled on hover as the entries are.
    pointerOver(widen, MOUSE);
    expect(label()).toHaveTextContent('Allarga la barra laterale');
    cleanup();
    renderLayout('drawer', '/', toggle);
    expect(screen.queryByRole('button', { name: /la barra laterale/ })).toBeNull();
  });
});

// L-89: with a practice open «/» is the reader, not the Scrivania: the entry leads to the Cronologia, which lists them too.
describe('Sidebar — the saved norms that changed, with a practice open', () => {
  afterEach(() => appStore.setState({ practices: [] }));
  it('leads to the Cronologia', () => {
    notices.normaChanges = 1;
    appStore.setState({ practices: [{ id: 'p1' }] } as never);
    renderSidebar('/pratiche');
    openUserMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /^Norme salvate aggiornate/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/history');
  });
});

describe('Sidebar — where each function lives (config/surfaces.ts)', () => {
  const SECTIONS: SectionId[] = ['opus', 'gymnasium', 'academia', 'forum'];

  it.each([['web', false], ['app', true]] as const)('draws on the %s no entry the table keeps off it', (surface, inApp) => {
    for (const section of SECTIONS) {
      cleanupAndRender('/', () => {
        surfaceAnswer.inApp = inApp;
        account.devMode = true;
        account.isValidator = true;
        notices.pendingReports = 1;
        // The server says Work is there: the table still decides the surface.
        workStore.setState({ gate: { state: 'present', status: workFx.status } });
        sectionStore.setState({ section });
      });
      const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href') ?? '');
      expect(hrefs.length, section).toBeGreaterThan(0);
      for (const href of hrefs) expect(pathShownOn(href.split('?')[0], surface), `${section}: ${href} on the ${surface}`).toBe(true);
    }
  });

  it('keeps Work’s gestionale off the web even where the server answers it, and draws it in the app', () => {
    cleanupAndRender('/', () => {
      surfaceAnswer.inApp = false;
      workStore.setState({ gate: { state: 'present', status: workFx.status } });
    });
    expect(screen.queryByRole('link', { name: /Quadro/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Rubrica/ })).toBeNull();
    cleanupAndRender('/', () => {
      surfaceAnswer.inApp = true;
      workStore.setState({ gate: { state: 'present', status: workFx.status } });
    });
    expect(screen.getByRole('link', { name: /Quadro/ })).toHaveAttribute('href', '/work/quadro');
    expect(screen.getByRole('link', { name: /Rubrica/ })).toBeInTheDocument();
  });
});

describe('Sidebar — the web, the community’s space (G-775)', () => {
  it('has no Work on the web, nor «Ricerca» in its place (T200): the search page keeps the Forum, with no practice, Agenda or tool of the app', () => {
    cleanupAndRender('/', () => {
      surfaceAnswer.inApp = false;
      plannerStore.setState({ todayCount: { work: 3, learn: 0, forum: 0 } });
    });
    expect(screen.queryByRole('group', { name: /Ricerca|Work/ })).toBeNull();
    expect(within(screen.getByRole('group', { name: 'Forum' })).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(WEB_FORUM_HREFS);
    expect(screen.queryByRole('link', { name: /Pratiche|Agenda|Quadro/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Sezione: Forum/ })).toBeInTheDocument();
  });

  it('puts the Forum and Learn as tabs on the web, in front of Labs', () => {
    surfaceAnswer.inApp = false;
    account.devMode = true;
    render(
      <MemoryRouter initialEntries={['/']}>
        <Sidebar theme="light" isOpen serviceHealth={serviceHealth} layout="wide" {...handlers} />
      </MemoryRouter>,
    );
    const tabs = within(screen.getByRole('group', { name: 'Sezioni' })).getAllByRole('button').map((b) => b.textContent);
    expect(tabs).toEqual(['Forum', 'Learn', 'Labs']);
  });

  it('keeps Learn’s study dossiers off the app (G-776), and its practices on', () => {
    cleanupAndRender('/learn/ripasso', () => { surfaceAnswer.inApp = true; });
    expect(screen.queryByRole('link', { name: /Dossier di studio/ })).toBeNull();
    cleanupAndRender('/learn/ripasso', () => { surfaceAnswer.inApp = false; });
    expect(screen.getByRole('link', { name: /Dossier di studio/ })).toBeInTheDocument();
    cleanupAndRender('/', () => { surfaceAnswer.inApp = true; sectionStore.setState({ section: 'opus' }); });
    expect(screen.getByRole('link', { name: 'Pratiche' })).toHaveAttribute('href', '/pratiche');
  });
});

// Guglielmo, 14/12: the desktop app is Work alone. No switcher, no tabs: a page of Learn or of the Forum, reached by an
// address, keeps Work's bar (G-788). Its logo leads to its practices, which come first (G-789); the web changes nothing.
describe('Sidebar — the desktop app is Work alone (G-788, G-789)', () => {
  /** Lets the sidebar's one question to `/local/online` be answered, and what it sets be drawn. */
  const settled = () => act(async () => { await Promise.resolve(); });

  it.each(['/learn/ripasso', '/forum'])('draws no switcher and no tabs on %s, and shows Work\'s entries', (path) => {
    for (const layout of ['wide', 'rail', 'drawer'] as const) {
      render(
        <MemoryRouter initialEntries={[path]}>
          <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
        </MemoryRouter>,
      );
      expect(screen.queryByRole('group', { name: 'Sezioni' }), layout).toBeNull();
      expect(screen.queryByRole('button', { name: /^Sezione:/ }), layout).toBeNull();
      expect(document.getElementById('tour-section-switcher'), layout).toBeNull();
      expect(hrefs(), layout).toEqual(OPUS_HREFS);
      expect(within(screen.getByRole('group', { name: 'Work' })).getAllByRole('link').map((a) => a.getAttribute('aria-label')), layout).toEqual(['Pratiche', 'Documenti', 'Ricerca', 'Agenda']);
      // None of Learn's or the Forum's entries.
      expect(screen.queryByRole('link', { name: /^(Oggi|Progressi|Le mie schede|Community|Dossier pubblici)/ }), layout).toBeNull();
      cleanup();
    }
  });

  it('keeps the section on Work whatever a stored section says', () => {
    sectionStore.setState({ section: 'forum' });
    renderSidebar('/forum');
    expect(hrefs()).toEqual(OPUS_HREFS);
  });

  it.each(['rail', 'wide', 'drawer'] as const)('leads the logo to the practices in the app (%s), and to the search on the web (G-789)', (layout) => {
    render(
      <MemoryRouter initialEntries={['/learn/ripasso']}>
        <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'LexCraft' })).toHaveAttribute('href', '/pratiche');
    cleanup();
    surfaceAnswer.inApp = false;
    render(
      <MemoryRouter initialEntries={['/learn/ripasso']}>
        <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'LexCraft' })).toHaveAttribute('href', '/');
  });

  it('puts «Pratiche» first among the app\'s entries, and keeps it first with Work\'s gestionale there', () => {
    renderSidebar('/pratiche');
    expect(hrefs()[0]).toBe('/pratiche');
    expect(within(screen.getByRole('group', { name: 'Work' })).getAllByRole('link')[0]).toHaveAccessibleName('Pratiche');
    cleanupAndRender('/pratiche', () => { workStore.setState({ gate: { state: 'present', status: workFx.status } }); });
    expect(hrefs().slice(0, 3)).toEqual(['/pratiche', '/documents', '/work/quadro']);
    expect(document.getElementById('tour-nav-dossier')).toBe(screen.getAllByRole('link', { name: 'Pratiche' })[0]);
  });

  describe('Learn and the Forum, at the foot of the bar, open in the browser', () => {
    const NAMES = ['Learn, si apre nel browser', 'Forum, si apre nel browser'];
    const answers = (available: boolean) => online.getOnlineState.mockResolvedValue({ available, signedIn: false, glosse: false });

    it.each(['rail', 'wide', 'drawer'] as const)('draws both in the app (%s) when the local server says an online origin is there', async (layout) => {
      answers(true);
      render(
        <MemoryRouter initialEntries={['/']}>
          <Sidebar theme="light" isOpen layout={layout} serviceHealth={serviceHealth} {...handlers} />
        </MemoryRouter>,
      );
      for (const name of NAMES) expect(await screen.findByRole('button', { name })).toBeInTheDocument();
      // They are buttons, not links: they leave the app, so no address of the app's own.
      expect(hrefs()).toEqual(OPUS_HREFS);
      // At the foot, over the user's own controls.
      const group = screen.getByRole('group', { name: 'Sul web di LexCraft' });
      expect(group.compareDocumentPosition(screen.getByRole('button', { name: /^Menu utente/ })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(document.getElementById('tour-sidebar')).not.toContainElement(group);
    });

    it('draws neither when the local server says no online origin is configured, or has no answer, or fails', async () => {
      for (const answer of [() => answers(false), () => online.getOnlineState.mockResolvedValue(null), () => online.getOnlineState.mockRejectedValue(new Error('down'))]) {
        cleanup();
        online.getOnlineState.mockReset();
        answer();
        renderSidebar('/');
        await waitFor(() => expect(online.getOnlineState).toHaveBeenCalledTimes(1));
        await settled();
        for (const name of NAMES) expect(screen.queryByRole('button', { name })).toBeNull();
        expect(screen.queryByRole('group', { name: 'Sul web di LexCraft' })).toBeNull();
      }
    });

    it('draws neither on the web, which does not even ask: Learn and the Forum are its own tabs', async () => {
      surfaceAnswer.inApp = false;
      answers(true);
      renderSidebar('/');
      await settled();
      expect(online.getOnlineState).not.toHaveBeenCalled();
      for (const name of NAMES) expect(screen.queryByRole('button', { name })).toBeNull();
      // The rail's one button, the web's switcher.
      expect(screen.getByRole('button', { name: /^Sezione:/ })).toBeInTheDocument();
    });

    it('opens Learn on the web in the browser, and says so; the window stays where it is', async () => {
      answers(true);
      renderSidebar('/pratiche');
      fireEvent.click(await screen.findByRole('button', { name: 'Learn, si apre nel browser' }));
      expect(online.openOnWeb).toHaveBeenCalledTimes(1);
      expect(online.openOnWeb).toHaveBeenCalledWith('/learn');
      await waitFor(() => expect(within(screen.getByRole('group', { name: 'Sul web di LexCraft' })).getByRole('status')).toHaveTextContent('Learn si apre nel browser.'));
      expect(screen.getByTestId('where')).toHaveTextContent('/pratiche');
    });

    it('opens the Forum on the web in the browser', async () => {
      answers(true);
      renderSidebar('/pratiche');
      fireEvent.click(await screen.findByRole('button', { name: 'Forum, si apre nel browser' }));
      expect(online.openOnWeb).toHaveBeenCalledWith('/forum');
      expect(online.openOnWeb).toHaveBeenCalledTimes(1);
    });

    it('says when the browser could not be opened', async () => {
      answers(true);
      online.openOnWeb.mockRejectedValue(new Error('no'));
      renderSidebar('/pratiche');
      fireEvent.click(await screen.findByRole('button', { name: 'Learn, si apre nel browser' }));
      await waitFor(() => expect(within(screen.getByRole('group', { name: 'Sul web di LexCraft' })).getByRole('status')).toHaveTextContent('Non riesco ad aprire il browser'));
    });

    it('leaves nothing unnamed once they are there', async () => {
      answers(true);
      renderSidebar('/');
      await screen.findByRole('button', { name: NAMES[0] });
      for (const el of [...screen.getAllByRole('link'), ...screen.getAllByRole('button')]) expect(el).toHaveAccessibleName();
    });
  });
});

// T201 (the owner, 17/12: «serve comunque un modo per connettere il profilo locale a quello lexcraft web»).
describe('Sidebar — the account on LexCraft online in the user menu (the app)', () => {
  beforeEach(() => {
    online.requestOnlineSignIn.mockReset().mockResolvedValue(undefined);
    online.signOutOnline.mockReset().mockResolvedValue(undefined);
  });

  it('offers to connect an account when none is, and asks the app to', async () => {
    online.getOnlineState.mockResolvedValue({ available: true, signedIn: false, glosse: false });
    renderSidebar();
    openUserMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Collega LexCraft online' }));
    expect(online.requestOnlineSignIn).toHaveBeenCalledTimes(1);
    expect(online.signOutOnline).not.toHaveBeenCalled();
  });

  it('offers to leave the account when one is connected, and only that: the local profile stays', async () => {
    online.getOnlineState.mockResolvedValue({ available: true, signedIn: true, glosse: true });
    renderSidebar();
    openUserMenu();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Esci da LexCraft online' }));
    expect(online.signOutOnline).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem', { name: 'Esci' })).toBeNull();
  });

  it('has no such entry without an online origin, nor on the web', async () => {
    online.getOnlineState.mockResolvedValue({ available: false, signedIn: false, glosse: false });
    renderSidebar();
    openUserMenu();
    await waitFor(() => expect(online.getOnlineState).toHaveBeenCalled());
    expect(screen.queryByRole('menuitem', { name: /LexCraft online/ })).toBeNull();
    cleanupAndRender('/', () => { surfaceAnswer.inApp = false; });
    openUserMenu();
    expect(screen.queryByRole('menuitem', { name: /LexCraft online/ })).toBeNull();
  });
});
