import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

// ---- mocks (hoisted) ----
const isMerltEnabledMock = vi.fn();
const account = vi.hoisted(() => ({ devMode: false }));

vi.mock('../../../features/merlt/featureFlag', () => ({
  isMerltEnabled: () => isMerltEnabledMock(),
}));

vi.mock('../../../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { username: 'test', email: 'test@example.com' },
    isAdmin: false,
    devMode: account.devMode,
    logout: vi.fn(),
  }),
}));

vi.mock('../../../hooks/useForumNotifications', () => ({
  useForumNotifications: () => ({ count: { total: 0 }, markRead: vi.fn(), refetch: vi.fn() }),
}));

vi.mock('../../../store/useAppStore', () => ({
  useAppStore: (selector: (s: unknown) => unknown) =>
    selector({ quickNorms: [], practices: [] }),
}));

// The pages loaded with their route: what the entries ask to fetch ahead.
const prepared = vi.hoisted(() => ({ paths: [] as string[] }));
vi.mock('../../../pageCode', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../pageCode')>()),
  preparePage: (path: string) => { prepared.paths.push(path); },
}));

import { Sidebar } from '../Sidebar';
import { coursesSwitchStore } from '../../features/studia/corsi/coursesSwitch';
import { tracesSwitchStore } from '../../features/studia/tracce/tracesSwitch';

// The desktop app: Work's entries, «Pratiche» among them, are the app's (G-775); Learn's are the web's (G-776).
const here = vi.hoisted(() => ({ inApp: true }));
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => here.inApp, useDesktopAppAnswer: () => here.inApp, desktopAppAnswer: () => Promise.resolve(here.inApp), _resetInDesktopAppForTests: () => {} }));

function renderSidebar(path = '/labs') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Sidebar
        theme="light"
        toggleTheme={vi.fn()}
        isOpen={true}
        closeMobile={vi.fn()}
        openSettings={vi.fn()}
        openKeyboardShortcuts={vi.fn()}
        serviceHealth={{ snapshot: { overall: 'online', services: [], checkedAt: '' }, refresh: vi.fn() }}
      />
    </MemoryRouter>,
  );
}

// The entries' addresses: the logo's link home, over them, is not an entry.
function navHrefs(): string[] {
  return screen
    .getAllByRole('link')
    .filter((a) => a.getAttribute('aria-label') !== 'LexCraft')
    .map((a) => a.getAttribute('href'))
    .filter((href): href is string => href !== null);
}

beforeEach(() => {
  here.inApp = true;
  isMerltEnabledMock.mockReturnValue(true);
  account.devMode = false;
  prepared.paths = [];
});

describe('Sidebar — a page loaded with its route is fetched ahead (P1)', () => {
  it('as its entry is pointed at, touched or focused', () => {
    renderSidebar('/');
    const dossier = screen.getAllByRole('link', { name: 'Pratiche' })[0];
    fireEvent.pointerEnter(dossier, { pointerType: 'mouse' });
    expect(prepared.paths).toEqual(['/pratiche']);
    fireEvent.pointerDown(screen.getByRole('link', { name: /^Agenda/ }));
    expect(prepared.paths).toEqual(['/pratiche', '/work/scadenziario']);
    fireEvent.focus(screen.getByRole('link', { name: 'Ricerca' }));
    expect(prepared.paths).toEqual(['/pratiche', '/work/scadenziario', '/']);
  });
});

// The MERL-T entries are Academia's, a section offered only in the development mode (sections spec S6, S12).
describe('Sidebar — the phone\'s drawer (LC98)', () => {
  it('after an entry, puts the focus on the title of the page reached, as on a computer', async () => {
    render(
      <MemoryRouter initialEntries={['/work/scadenziario']}>
        <main>
          <Sidebar
            theme="light"
            toggleTheme={vi.fn()}
            isOpen={true}
            layout="drawer"
            closeMobile={vi.fn()}
            openSettings={vi.fn()}
            openKeyboardShortcuts={vi.fn()}
            serviceHealth={{ snapshot: { overall: 'online', services: [], checkedAt: '' }, refresh: vi.fn() }}
          />
          <Routes>
            <Route path="/work/scadenziario" element={<h1 data-page-title="">Attività</h1>} />
            {/* Another page, another element (as in the app): not the same h1 with new words. */}
            <Route path="/pratiche" element={<section><h1 data-page-title="">Le pratiche</h1></section>} />
          </Routes>
        </main>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Pratiche' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Le pratiche' })).toHaveFocus());
  });
});

describe('Sidebar navigation (MERL-T single entry)', () => {
  // Academia is the web's: the desktop app is Work alone (G-788).
  beforeEach(() => {
    here.inApp = false;
  });

  it('development mode on → Academia holds "Assistente" (hub) plus "Grafo" (the deliberation surface)', () => {
    // Slice 3 D1 had a single entry; Slice 4 Decision A (absorb) made /labs/grafo
    // the Q&A surface and points the sidebar at it too, the hub stays /labs.
    account.devMode = true;
    renderSidebar();
    const hrefs = navHrefs();
    expect(hrefs).toEqual(['/labs', '/labs/grafo']);
    // exactly one hub entry
    expect(hrefs.filter((h) => h === '/labs')).toHaveLength(1);
  });

  it('development mode off → no MERL-T entry at all, flag on or not', () => {
    // In the app, Work's entries with the practices first (G-789).
    here.inApp = true;
    renderSidebar('/');
    expect(navHrefs()).toEqual(['/pratiche', '/documents', '/', '/work/scadenziario']);
  });

  it('flag off → no MERL-T entry at all, even in the development mode', () => {
    account.devMode = true;
    isMerltEnabledMock.mockReturnValue(false);
    renderSidebar();
    const hrefs = navHrefs();
    expect(hrefs).toEqual([]);
    expect(hrefs.some((h) => h.startsWith('/labs'))).toBe(false);
  });
});

// «Percorsi», second in «Studia», behind the switch `lingo_courses` (courses spec §6.1, §10.10).
describe('Sidebar — Gymnasium\'s «Percorsi»', () => {
  // Learn is the web's (G-776).
  beforeEach(() => {
    here.inApp = false;
  });
  afterEach(() => coursesSwitchStore.setState({ state: 'unknown' }));
  const studia = () => navHrefs().filter((h) => h.startsWith('/learn') || h === '/pratiche');

  it('is absent while the switch is off or not yet read', () => {
    for (const state of ['unknown', 'off'] as const) {
      coursesSwitchStore.setState({ state });
      const { unmount } = renderSidebar('/learn/ripasso');
      expect(studia()).toEqual(['/learn/attivita/scadenziario', '/pratiche', '/learn/ripasso', '/learn/progressi', '/learn/comunita', '/learn/schede']);
      unmount();
    }
  });

  it('comes after Oggi, before Progressi, once the switch is on', () => {
    coursesSwitchStore.setState({ state: 'on' });
    renderSidebar('/learn/ripasso');
    expect(studia()).toEqual(['/learn/attivita/scadenziario', '/pratiche', '/learn/ripasso', '/learn/percorsi', '/learn/progressi', '/learn/comunita', '/learn/schede']);
    expect(screen.getByRole('link', { name: 'Percorsi' })).toBeInTheDocument();
  });

  it('draws the exam traces only while their own switch is on', () => {
    tracesSwitchStore.setState({ state: 'on' });
    renderSidebar('/learn/ripasso');
    expect(studia()).toEqual(['/learn/attivita/scadenziario', '/pratiche', '/learn/ripasso', '/learn/tracce', '/learn/progressi', '/learn/comunita', '/learn/schede']);
    act(() => tracesSwitchStore.setState({ state: 'unknown' }));
    expect(studia()).not.toContain('/learn/tracce');
  });
});
