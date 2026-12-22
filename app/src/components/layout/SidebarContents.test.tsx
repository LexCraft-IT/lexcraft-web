import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const account = vi.hoisted(() => ({ devMode: false }));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', username: 'tester' }, isAdmin: false, devMode: account.devMode, isValidator: false, logout: vi.fn() }),
}));
// The web: Learn and the Forum are its own (G-788).
const surface = vi.hoisted(() => ({ inApp: false as boolean | undefined }));
vi.mock('../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => surface.inApp === true, useDesktopAppAnswer: () => surface.inApp, _resetInDesktopAppForTests: () => {} }));
vi.mock('../../hooks/useForumNotifications', () => ({
  useForumNotifications: () => ({ count: { total: 3, normaChanges: 0, community: 1 }, markRead: vi.fn(), refetch: vi.fn() }),
}));
// In the app the bar's foot asks the local server for LexCraft online: none here.
vi.mock('../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/localOnline')>()),
  getOnlineState: vi.fn(async () => null),
}));
const services = vi.hoisted(() => ({ feed: vi.fn(), progress: vi.fn(), courses: vi.fn() }));
vi.mock('../../services/articleDiscussionService', () => ({ articleDiscussionService: { feed: services.feed } }));
vi.mock('../../services/studiaService', () => ({ studiaService: { progress: services.progress } }));
vi.mock('../../services/corsiService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/corsiService')>()),
  corsiService: { list: services.courses },
}));
const undo = vi.hoisted(() => ({ close: vi.fn() }));
vi.mock('../features/practice/practiceUndo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../features/practice/practiceUndo')>()),
  closePracticeWithUndo: undo.close,
}));
const switches = vi.hoisted(() => ({ courses: 'on', traces: 'on' }));
vi.mock('../features/studia/corsi/coursesSwitch', () => ({ useCoursesSwitch: () => switches.courses }));
vi.mock('../features/studia/tracce/tracesSwitch', () => ({ useTracesSwitch: () => switches.traces }));

import { Sidebar } from './Sidebar';
import { act, fireEvent } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { appStore } from '../../store/useAppStore';
import type { Practice } from '../../utils/practice';
import { sectionStore } from '../../features/sections/useSection';
import { _resetSidebarReadsForTests } from './sidebarReads';
import { workStore } from '../features/work/workStore';
import type { SidebarLayout } from './sidebarWidth';

const health = { snapshot: { overall: 'online' as const, services: [], checkedAt: '' }, refresh: vi.fn(() => Promise.resolve()) };
const handlers = { toggleTheme: vi.fn(), closeMobile: vi.fn(), openSettings: vi.fn(), openKeyboardShortcuts: vi.fn() };

function bar(path: string, layout: SidebarLayout = 'wide', isOpen = true) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Sidebar theme="light" isOpen={isOpen} layout={layout} serviceHealth={health} {...handlers} />
    </MemoryRouter>,
  );
}

const thread = (id: string, lastActivityAt: string, extra: object = {}) => ({
  id, title: `Discussione ${id}`, excerpt: '', normaKey: 'k', articleId: '1', articleLabel: 'art. 1', version: null, articleUrn: null,
  target: { kind: 'article' }, decisionLabel: null, passage: null, user: { id: 'u2', username: 'altro' }, materia: 'DIRITTO_CIVILE', voteCount: 0,
  userVoted: false, replyCount: 2, acceptedCommentId: null, createdAt: lastActivityAt, lastActivityAt, editedAt: null, deleted: false,
  locked: false, isOwner: false, ...extra,
});
const page = (data: unknown[]) => ({ data, pagination: { page: 1, limit: 5, total: data.length, pages: 1 } });
const course = (id: string, prossimo: unknown, stato = 'in-corso') => ({
  id, titolo: `Percorso ${id}`, materia: 'DIRITTO_CIVILE', stato, competenze: { acquisite: 1, totale: 4 }, moduli: { contati: 2, previsti: 6 }, prossimo, createdAt: '2026-12-01',
});
const progress = (dovute: number) => ({ oggi: { giorno: '2026-12-17', ripassi: 0, obiettivo: 10, raggiunto: false, dovute, nuove: 0 } });

beforeEach(() => {
  // The web's answer, known: the bar's gate sends no real request.
  workStore.setState({ gate: { state: 'absent' } });
  _resetSidebarReadsForTests();
  surface.inApp = false;
  account.devMode = false;
  switches.courses = 'on';
  switches.traces = 'on';
  services.feed.mockReset();
  services.progress.mockReset().mockResolvedValue(progress(0));
  services.courses.mockReset().mockResolvedValue([]);
  services.feed.mockResolvedValue(page([]));
});
afterEach(() => localStorage.removeItem('visualex.studia.simulazione'));

describe('the web bar\'s Forum (T200)', () => {
  it('lists the discussions followed first, the reader\'s own and those replied to, the latest active first, then the areas', async () => {
    sectionStore.setState({ section: 'forum' });
    services.feed.mockImplementation(async ({ mine }: { mine?: boolean }) => (mine
      ? page([thread('a', '2026-12-10T10:00:00Z'), thread('gone', '2026-12-16T10:00:00Z', { deleted: true })])
      : page([thread('b', '2026-12-15T10:00:00Z'), thread('a', '2026-12-10T10:00:00Z')])));
    bar('/forum');
    const followed = await screen.findByRole('group', { name: 'Discussioni che segui' });
    const rows = within(followed).getAllByRole('link');
    expect(rows.map((a) => a.getAttribute('href'))).toEqual(['/forum/community/b', '/forum/community/a']);
    expect(rows[0]).toHaveAccessibleName('Discussione b, 2 risposte · Diritto civile');
    expect(services.feed).toHaveBeenCalledWith({ mine: true, limit: 5 });
    expect(services.feed).toHaveBeenCalledWith({ participated: true, limit: 5 });
    // The areas after them, with their unread counts.
    const areas = screen.getByRole('group', { name: 'Aree' });
    expect(within(areas).getAllByRole('link').map((a) => a.getAttribute('aria-label'))).toEqual(['Attività', 'Dossier pubblici, 2 notifiche', 'Community, 1 notifiche']);
    expect(followed.compareDocumentPosition(areas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('says so when none is followed, and in one line when the read fails', async () => {
    sectionStore.setState({ section: 'forum' });
    const { unmount } = bar('/forum');
    expect(await screen.findByText('Nessuna discussione')).toBeInTheDocument();
    unmount();
    _resetSidebarReadsForTests();
    services.feed.mockRejectedValue(new Error('down'));
    bar('/forum');
    expect(await screen.findByText('Le discussioni non si leggono ora.')).toBeInTheDocument();
  });

  it('asks once for both copies of the bar, and nothing in the rail nor in the closed drawer beside it', async () => {
    sectionStore.setState({ section: 'forum' });
    // A computer with the bar narrowed: the rail, and the phone's drawer mounted and closed (`Layout`).
    const narrowed = [bar('/forum', 'rail'), bar('/forum', 'drawer', false)];
    expect(screen.queryAllByText('Nessuna discussione')).toHaveLength(0);
    expect(services.feed).not.toHaveBeenCalled();
    narrowed.forEach((page) => page.unmount());
    bar('/forum', 'wide');
    bar('/forum', 'drawer');
    await screen.findAllByText('Nessuna discussione');
    expect(services.feed).toHaveBeenCalledTimes(2);
  });
});

describe('the web bar\'s reads (T200)', () => {
  it('reads nothing before the surface is known, nor in the app', () => {
    for (const inApp of [undefined, true]) {
      surface.inApp = inApp;
      sectionStore.setState({ section: 'forum' });
      bar('/forum').unmount();
      sectionStore.setState({ section: 'gymnasium' });
      bar('/learn/ripasso').unmount();
    }
    expect(services.feed).not.toHaveBeenCalled();
    expect(services.progress).not.toHaveBeenCalled();
    expect(services.courses).not.toHaveBeenCalled();
  });

  it('reads the review of today in Learn only', async () => {
    sectionStore.setState({ section: 'forum' });
    bar('/forum');
    await screen.findByText('Nessuna discussione');
    expect(services.progress).not.toHaveBeenCalled();
  });
});

describe('the web bar\'s Learn (T200)', () => {
  it('says under «Oggi» how many cards are due', async () => {
    sectionStore.setState({ section: 'gymnasium' });
    services.progress.mockResolvedValue(progress(12));
    bar('/learn/ripasso');
    expect(await screen.findByRole('link', { name: 'Oggi, 12 schede da ripassare' })).toHaveTextContent('Oggi12 schede da ripassare');
  });

  it('lists the courses under way, and the exams and the essays kept in this browser as simulations', async () => {
    sectionStore.setState({ section: 'gymnasium' });
    services.courses.mockResolvedValue([
      course('c1', { tipo: 'modulo', id: 'm3', ordine: 3, titolo: 'Il contratto' }),
      course('c2', { tipo: 'esame', id: 'e1' }),
      course('c3', null, 'superato'),
    ]);
    const now = Date.now();
    localStorage.setItem('visualex.studia.simulazione', JSON.stringify({
      t1: { trace: { id: 't1', titolo: 'Parere sul contratto', testoTraccia: 'x', origine: {}, condizioni: {} }, startedAt: now, durationSeconds: 3600, text: '', savedAt: null, deliveredAt: null, deliveredBy: null },
    }));
    bar('/learn/ripasso');
    const courses = await screen.findByRole('group', { name: 'Percorsi in corso' });
    await within(courses).findByRole('link', { name: /^Percorso c1/ });
    expect(within(courses).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/learn/percorsi/c1']);
    expect(within(courses).getByRole('link', { name: /^Percorso c1/ })).toHaveAccessibleName('Percorso c1, Prossimo: modulo 3, Il contratto');
    const simulations = screen.getByRole('group', { name: 'Simulazioni d’esame' });
    expect(within(simulations).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/learn/percorsi/c2/esami/e1', '/learn/tracce/t1/simulazione']);
    expect(within(simulations).getByRole('link', { name: /^Parere sul contratto, In corso, scade il/ })).toBeInTheDocument();
  });

  it('says so when there is no course nor simulation, and draws neither group with their switches off', async () => {
    sectionStore.setState({ section: 'gymnasium' });
    const { unmount } = bar('/learn/ripasso');
    expect(await screen.findByText('Nessun percorso in corso')).toBeInTheDocument();
    expect(await screen.findByText('Nessuna simulazione')).toBeInTheDocument();
    unmount();
    switches.courses = 'off';
    switches.traces = 'off';
    bar('/learn/ripasso');
    expect(screen.queryByRole('group', { name: 'Percorsi in corso' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Simulazioni d’esame' })).toBeNull();
    expect(services.courses).toHaveBeenCalledTimes(1);
  });

  it('says the simulations cannot be read when the courses fail and no essay is kept', async () => {
    sectionStore.setState({ section: 'gymnasium' });
    switches.traces = 'off';
    services.courses.mockRejectedValue(new Error('down'));
    bar('/learn/ripasso');
    expect(await screen.findByText('Le simulazioni non si leggono ora.')).toBeInTheDocument();
    expect(screen.queryByText('Nessuna simulazione')).toBeNull();
  });
});

// T200: «Letture aperte», the reading tables open in this browser, at the top of the web bar.
describe('the web bar\'s «Letture aperte» (T200)', () => {
  const article = (n: string) => ({ article_text: `Art. ${n}`, norma_data: { tipo_atto: 'codice civile', numero_articolo: n, versione: 'vigente' } });
  const table = (id: string, label: string, articles: string[]): Practice => ({
    id, label, labelIsCustom: false, beside: [], decisions: [],
    acts: [{ id: `${id}-act`, key: 'codice civile', norma: { tipo_atto: 'codice civile' }, articles: articles.map(article), isCollapsed: false }],
  } as unknown as Practice);
  function Where() {
    return <span data-testid="where">{useLocation().pathname}</span>;
  }
  const at = (path: string, layout: SidebarLayout = 'wide') => render(
    <MemoryRouter initialEntries={[path]}>
      <Where />
      <Sidebar theme="light" isOpen layout={layout} serviceHealth={health} {...handlers} />
    </MemoryRouter>,
  );

  beforeEach(() => {
    undo.close.mockReset();
    sectionStore.setState({ section: 'forum' });
    appStore.setState({ practices: [table('p1', 'Ricerca del 16 dicembre', ['2043', '2059']), table('p2', 'Ricerca del 17 dicembre', ['1453'])], activePracticeId: 'p2' });
  });
  afterEach(() => appStore.setState({ practices: [], activePracticeId: null }));

  it('lists the open tables with the act and the count of articles, over the sections; none, not drawn', () => {
    at('/forum');
    const readings = screen.getByRole('group', { name: 'Letture aperte' });
    expect(within(readings).getAllByRole('button', { name: /^Apri/ }).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Apri Ricerca del 16 dicembre, Codice civile · 2 articoli',
      'Apri Ricerca del 17 dicembre, Codice civile · 1 articolo',
    ]);
    expect(readings.compareDocumentPosition(screen.getByRole('group', { name: 'Sezioni' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    act(() => appStore.setState({ practices: [], activePracticeId: null }));
    expect(screen.queryByRole('group', { name: 'Letture aperte' })).toBeNull();
  });

  it('opens a table again on the search page, and closes one with «Annulla» (the ×)', () => {
    at('/forum');
    fireEvent.click(screen.getByRole('button', { name: /^Apri Ricerca del 16 dicembre/ }));
    expect(appStore.getState().activePracticeId).toBe('p1');
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
    expect(handlers.closeMobile).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi il tavolo: Ricerca del 17 dicembre' }));
    expect(undo.close).toHaveBeenCalledWith('p2');
  });

  it('marks the table on screen, on the search page only', () => {
    at('/');
    expect(screen.getByRole('button', { name: /^Apri Ricerca del 17 dicembre/ })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: /^Apri Ricerca del 16 dicembre/ })).not.toHaveAttribute('aria-current');
  });

  it('lists every open table, not dossiers\' tables, and an empty one by its name alone', () => {
    const many = ['1', '2', '3', '4', '5'].map((n) => table(`t${n}`, `Ricerca ${n}`, ['2043']));
    const bound = { ...table('d1', 'Pratica del dossier', ['1']), dossierId: 'dossier-1' } as Practice;
    const empty = { ...table('e1', 'Tavolo vuoto', []), acts: [] } as Practice;
    appStore.setState({ practices: [...many, bound, empty], activePracticeId: 't1' });
    at('/forum');
    const names = within(screen.getByRole('group', { name: 'Letture aperte' })).getAllByRole('button', { name: /^Apri/ }).map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual([...many.map((p) => `Apri ${p.label}, Codice civile · 1 articolo`), 'Apri Tavolo vuoto']);
  });

  it('is not drawn in the rail nor in the app', () => {
    at('/forum', 'rail').unmount();
    expect(screen.queryByRole('group', { name: 'Letture aperte' })).toBeNull();
    surface.inApp = true;
    at('/pratiche');
    expect(screen.queryByRole('group', { name: 'Letture aperte' })).toBeNull();
  });
});
