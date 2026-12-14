import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render as renderPage, renderHook } from '@testing-library/react';
import { BrowserRouter, MemoryRouter, useLocation } from 'react-router-dom';
import { useEffect, type ReactNode } from 'react';

const account = vi.hoisted(() => ({ devMode: false }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ devMode: account.devMode }) }));
// The surface (`useSurface`): not known, as before the local server answers, unless a test says the app.
const surface = vi.hoisted(() => ({ value: undefined as 'web' | 'app' | undefined }));
vi.mock('../../hooks/useSurface', () => ({ useSurface: () => surface.value }));

import { homeOn, sectionForPath, sectionsOn } from './sections';
import { sectionOfDossierKind, sectionStore, useSection } from './useSection';

function render(path: string) {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
  return renderHook(() => ({ ...useSection(), pathname: useLocation().pathname }), { wrapper });
}

beforeEach(() => {
  surface.value = undefined;
  account.devMode = false;
  sectionStore.setState({ section: 'opus', dossierKind: 'lavoro' });
  vi.unstubAllEnvs();
});

describe('sectionForPath (spec S1)', () => {
  it.each([
    ['/learn', 'gymnasium'],
    ['/learn/ripasso/sessione', 'gymnasium'],
    ['/forum', 'forum'],
    ['/forum/community', 'forum'],
    ['/labs', 'academia'],
    ['/labs/valida', 'academia'],
    ['/labs/grafo', 'academia'],
    ['/work', 'opus'],
    ['/work/scadenziario', 'opus'],
    ['/work/cestino', 'opus'],
  ])('%s belongs to %s', (path, section) => expect(sectionForPath(path)).toBe(section));

  it.each(['/', '/pratiche', '/documents', '/history', '/collega-app', '/sentenze/cass/1/2024', '/studiare', '/forums', '/opuscolo'])(
    '%s is a Corpus page, of no section',
    (path) => expect(sectionForPath(path)).toBeNull(),
  );
});

describe('useSection', () => {
  it('starts in Opus with nothing stored (S2)', () => {
    expect(render('/').result.current.section).toBe('opus');
  });

  it('takes the section from a page of one section, and keeps it on the Corpus pages after it (S1)', () => {
    render('/forum');
    expect(sectionStore.getState().section).toBe('forum');
    expect(render('/pratiche').result.current.section).toBe('forum');
  });

  it('offers Academia only with the development mode, and falls back to Opus without it (S12)', () => {
    sectionStore.setState({ section: 'academia' });
    const off = render('/');
    expect(off.result.current.sections.map((s) => s.id)).toEqual(['opus', 'gymnasium', 'forum']);
    expect(off.result.current.section).toBe('opus');
    account.devMode = true;
    const on = render('/');
    expect(on.result.current.sections.map((s) => s.id)).toEqual(['opus', 'gymnasium', 'academia', 'forum']);
    expect(on.result.current.section).toBe('academia');
  });

  it('leaves Gymnasium out when VITE_FEATURE_STUDIA is off', () => {
    vi.stubEnv('VITE_FEATURE_STUDIA', 'false');
    sectionStore.setState({ section: 'gymnasium' });
    const { result } = render('/');
    expect(result.current.sections.map((s) => s.id)).toEqual(['opus', 'forum']);
    expect(result.current.section).toBe('opus');
  });

  it('puts a dossier in its kind\'s section, and every one in Opus with Gymnasium off', () => {
    expect([sectionOfDossierKind('studio'), sectionOfDossierKind('lavoro'), sectionOfDossierKind(null)]).toEqual(['gymnasium', 'opus', 'opus']);
    vi.stubEnv('VITE_FEATURE_STUDIA', 'false');
    expect(sectionOfDossierKind('studio')).toBe('opus');
  });

  it('switches section when the browser refuses to save it (full or blocked storage)', () => {
    const setItem = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { result } = render('/');
      act(() => result.current.chooseSection('forum'));
      expect(result.current.pathname).toBe('/forum');
      expect(result.current.section).toBe('forum');
      expect(warn).toHaveBeenCalled();
    } finally {
      setItem.mockRestore();
      warn.mockRestore();
    }
  });

  it('keeps the kind of the last of Opus and Gymnasium for the dossiers, through Academia and the Forum (S7)', () => {
    const { result } = render('/');
    act(() => result.current.chooseSection('gymnasium'));
    act(() => result.current.chooseSection('forum'));
    expect(sectionStore.getState().dossierKind).toBe('studio');
    act(() => result.current.chooseSection('opus'));
    expect(sectionStore.getState().dossierKind).toBe('lavoro');
  });

  it("stores a choice and goes to the section's page (S4)", () => {
    const { result } = render('/');
    act(() => result.current.chooseSection('gymnasium'));
    expect(sectionStore.getState().section).toBe('gymnasium');
    expect(result.current.pathname).toBe('/learn/ripasso');
    act(() => result.current.chooseSection('opus'));
    // On the web Work's place is «Ricerca» (G-775), whose home is the search; in the app Opus opens on its Agenda (P1b).
    expect(result.current.pathname).toBe('/');
  });
});

describe('the app is Work alone (G-788, G-789)', () => {
  it('has Work as its only section, opening on «Pratiche»', () => {
    const sections = sectionsOn('app');
    expect(sections.map((section) => section.id)).toEqual(['opus']);
    expect(sections[0]).toMatchObject({ name: 'Work', home: '/pratiche', homeName: 'Pratiche' });
  });

  it('leads home to the practices in the app and to the search on the web', () => {
    expect(homeOn('app')).toBe('/pratiche');
    expect(homeOn('web')).toBe('/');
  });

  it('keeps the web\'s sections, with «Ricerca» for Work (G-775)', () => {
    expect(sectionsOn('web').map((section) => [section.id, section.name])).toEqual([['opus', 'Ricerca'], ['gymnasium', 'Learn'], ['academia', 'Labs'], ['forum', 'Forum']]);
    expect(sectionsOn('web')[0].home).toBe('/');
  });
});

// G-788: the app is Work alone, so the section it keeps is Work's: a page of Learn or of the Forum does not make it the
// last one, and one kept from before goes back to Work (the Scrivania and a task added without a practice read it).
describe('useSection in the desktop app', () => {
  it('keeps Work on a page of Learn, and takes a section kept from before back to Work', () => {
    surface.value = 'app';
    sectionStore.setState({ section: 'forum', dossierKind: 'lavoro' });
    const { result } = render('/learn/ripasso');
    expect(result.current.section).toBe('opus');
    expect(sectionStore.getState().section).toBe('opus');
    expect(sectionStore.getState().dossierKind).toBe('lavoro');
  });

  it('on the web a page of Learn still makes it the last section', () => {
    surface.value = 'web';
    render('/learn/ripasso');
    expect(sectionStore.getState().section).toBe('gymnasium');
  });
});

// The review of T188: on the web the stored section is written before the address changes (the router's transition);
// choosing «Ricerca» from Learn must end on Work's section at `/`, not on Learn's, written back from the old address.
describe('useSection on the web, choosing «Ricerca» from Learn', () => {
  it('leaves the stored section on Work and the address on the search', async () => {
    surface.value = 'web';
    window.history.replaceState(null, '', '/learn/ripasso');
    sectionStore.setState({ section: 'gymnasium', dossierKind: 'studio' });
    const probe: { choose: ReturnType<typeof useSection>['chooseSection'] } = { choose: () => {} };
    function Probe() {
      const { section, chooseSection } = useSection();
      useEffect(() => {
        probe.choose = chooseSection;
      });
      return <span data-testid="where">{`${useLocation().pathname}|${section}`}</span>;
    }
    const page = renderPage(<BrowserRouter><Probe /></BrowserRouter>);
    expect(page.getByTestId('where').textContent).toBe('/learn/ripasso|gymnasium');
    await act(async () => { probe.choose('opus', { still: true }); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 50)); });
    expect(page.getByTestId('where').textContent).toBe('/|opus');
    expect(sectionStore.getState().section).toBe('opus');
    page.unmount();
    window.history.replaceState(null, '', '/');
  });
});
