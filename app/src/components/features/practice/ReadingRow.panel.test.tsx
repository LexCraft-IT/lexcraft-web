import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real reader on the «lettura pulita»: the windows beside share one panel, drawn by the active window's article.
vi.mock('../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true, isDesktopViewport: () => true, useMediaQuery: () => true }));
vi.mock('../../../spike/variante', async (importOriginal) => ({ ...(await importOriginal<object>()), useVariante: () => 'b' }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: false }) }));
vi.mock('../../../services/legalFetch', () => ({ legalFetch: vi.fn() }));
vi.mock('../../../utils/actStructureCache', () => ({
  fetchActTree: () => Promise.resolve({ articles: [], metadata: { annexes: [] } }),
  fetchActRubriche: () => Promise.resolve({ rubriche: {}, abrogati: [], parts: [] }),
}));
vi.mock('../../../services/articleDiscussionService', () => ({
  articleDiscussionService: {
    list: vi.fn().mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, pages: 1 } }),
    listPassages: vi.fn().mockResolvedValue([]),
    create: vi.fn(), comment: vi.fn(), report: vi.fn(), voteThread: vi.fn(), voteComment: vi.fn(), setPassageReleased: vi.fn(),
  },
}));
vi.mock('../../../services/studiaService', () => ({ studiaService: { forArticle: () => Promise.resolve([]) } }));
vi.mock('../../../services/authService', () => ({ isSessionKnown: () => true, isAuthenticated: () => true }));
vi.mock('../../../services/notificationService', () => ({ notificationService: { checkNorma: vi.fn().mockResolvedValue({ changed: false }) } }));
vi.mock('../../../features/merlt/useMerltFeatures', () => ({
  useMerltFeatures: () => ({ canContribute: false, qaAskable: false, consentLevel: 'none', merltEnabled: false }),
}));
vi.mock('../../../plugins/PluginSlot', () => ({ PluginSlot: () => null }));
vi.mock('../dossier/AddToDossierPopover', () => ({ AddToDossierPopover: () => null }));
vi.mock('../decisions/DecisionEntryView', () => ({ DecisionEntryView: () => <div data-testid="decision-reader" /> }));
vi.mock('../decisions/DecisionSearchTabView', () => ({ DecisionSearchTabView: () => <div /> }));
vi.mock('../workspace/LazyStudyMode', () => ({ LazyStudyMode: () => null }));
vi.mock('../search/CaseLawSection', () => ({
  CaseLawSection: ({ norma }: { norma: { numero_articolo: string } }) => <div data-testid="caselaw-index" data-article={norma.numero_articolo} />,
}));
// The voice's first three (the whole index opens in the window, in the text's place).
vi.mock('../search/caseLaw/CaseLawPreview', () => ({
  CaseLawPreview: ({ norma, onOpenAll }: { norma: { numero_articolo: string }; onOpenAll: () => void }) => (
    <div data-testid="caselaw" data-article={norma.numero_articolo}><button type="button" data-voice-action="" onClick={onOpenAll}>Tutte le 3</button></div>
  ),
}));

import { appStore } from '../../../store/useAppStore';
import { L24, article } from '../../../utils/__fixtures__/savedWorkspaces';
import { besideRefFor, practiceArticleKey } from '../../../utils/practice';
import { ReadingRow } from './ReadingRow';
import { openPracticeWindow } from './practiceSwitch';
import { _resetPanelClosedForTests } from '../../../spike/variante';

const s = () => appStore.getState();
const row = () => (
  <MemoryRouter>
    <ReadingRow onViewPdf={vi.fn()} onCrossReference={vi.fn()} streaming={null} />
  </MemoryRouter>
);
const windows = () => screen.queryAllByTestId('reading-window');
const panel = () => screen.getByTestId('reading-row-panel');

const withUrn = (n: string) => {
  const a = article(L24, n);
  return { ...a, norma_data: { ...a.norma_data, urn: `urn:nir:stato:legge:2017-03-08;24~art${n}` }, article_text: `Art. ${n}\n\nTesto ${n}.` };
};

function setup() {
  const { practiceId, actId } = s().addArticlesToPractice(null, L24, [withUrn('5'), withUrn('7')]);
  for (const key of Object.keys(s().practiceRows)) s().setRowOpen(key, false);
  for (const n of ['5', '7']) s().openBeside(practiceId, besideRefFor({ kind: 'article', actId, articleKey: practiceArticleKey(withUrn(n)) }));
  return { practiceId, actId };
}

beforeEach(() => {
  // A row wide enough for the panel and two windows of their least (2 × 560 + 16 after a third for the panel).
  window.innerWidth = 1800;
  appStore.setState({
    practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null,
    readingBackStack: [], windowFocusRequest: null, phoneReader: null, structureWindow: { blockId: null },
    highlights: [], annotations: [], bookmarks: [],
    loadAnnotationsForArticle: vi.fn(), loadHighlightsForArticle: vi.fn(),
  });
});
afterEach(() => vi.restoreAllMocks());

describe('«Apri accanto»: one panel for the windows beside (ramo banco)', () => {
  it('draws one panel with the margin\'s voices, after the windows, and none inside them', () => {
    setup();
    render(row());
    expect(windows()).toHaveLength(2);
    const panels = document.querySelectorAll('[data-panel]');
    expect(panels).toHaveLength(1);
    expect(panel()).toContainElement(panels[0] as HTMLElement);
    for (const win of windows()) expect(win.querySelector('[data-panel]')).toBeNull();
    // «A margine» is a column of voices, each a heading with its toggle (R4): no tabs.
    expect(within(panel()).queryByRole('tab')).toBeNull();
    const voices = within(panel()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(voices).toEqual(expect.arrayContaining(['Giurisprudenza', 'Le tue note0', 'Schede di studio', 'Vigenza']));
    // The case law's first three and the official source are the panel's: nothing under the windows' texts; the whole
    // index waits in the window, hidden, for «Tutte le N».
    for (const win of windows()) {
      expect(within(win).queryByTestId('caselaw')).toBeNull();
      expect(within(win).getByTestId('caselaw-index')).not.toBeVisible();
      expect(within(win).queryByText('Visualizza fonte ufficiale')).toBeNull();
    }
  });

  it('follows the newest window, then the one pressed: pressing the first shows the case law of its article', () => {
    setup();
    render(row());
    const [first, second] = windows();
    expect(within(panel()).getByTestId('caselaw')).toHaveAttribute('data-article', '7');
    expect(second).toHaveAttribute('data-active');
    expect(first).not.toHaveAttribute('data-active');

    fireEvent.pointerDown(within(first).getByText(/Testo 5/));
    expect(within(panel()).getByTestId('caselaw')).toHaveAttribute('data-article', '5');
    expect(windows()[0]).toHaveAttribute('data-active');
    expect(windows()[1]).not.toHaveAttribute('data-active');

    // And back: the second one.
    fireEvent.pointerDown(within(windows()[1]).getByText(/Testo 7/));
    expect(within(panel()).getByTestId('caselaw')).toHaveAttribute('data-article', '7');
  });

  it('a window the panel follows is the one that takes the focus too', () => {
    setup();
    render(row());
    act(() => windows()[0].focus());
    expect(within(panel()).getByTestId('caselaw')).toHaveAttribute('data-article', '5');
  });

  it('a decision\'s window does not take the panel: it stays on the article read last', () => {
    const { practiceId } = setup();
    const REF = { corte: 'cassazione' as const, archivio: 'civile' as const, numero: 11111, anno: 2020 };
    s().closeBeside(practiceId, s().practices[0].beside[0].id);
    const { decisionId } = s().openDecision(REF, { practiceId, beside: false, open: false });
    s().openBeside(practiceId, besideRefFor({ kind: 'decision', decisionId }));
    render(row());
    const [article7, decision] = windows();
    fireEvent.pointerDown(decision);
    expect(within(panel()).getByTestId('caselaw')).toHaveAttribute('data-article', '7');
    expect(article7).toHaveAttribute('data-active');
    expect(decision).not.toHaveAttribute('data-active');
  });

  it('closing the active window gives the panel to the one left', () => {
    setup();
    render(row());
    fireEvent.click(within(windows()[1]).getByRole('button', { name: /^Chiudi la finestra/ }));
    expect(windows()).toHaveLength(1);
    expect(within(panel()).getByTestId('caselaw')).toHaveAttribute('data-article', '5');
  });

  it('two windows on a laptop (a 1200 px row): no panel rather than a row that scrolls sideways (12/12)', () => {
    window.innerWidth = 1200;
    setup();
    render(row());
    expect(windows()).toHaveLength(2);
    expect(screen.queryByTestId('reading-row-panel')).toBeNull();
    // one window left: the panel is back
    fireEvent.click(within(windows()[1]).getByRole('button', { name: /^Chiudi la finestra/ }));
    expect(windows()).toHaveLength(1);
    expect(panel()).toBeInTheDocument();
  });

  it('too narrow for even one window and the panel: no panel, the windows share the row', () => {
    window.innerWidth = 800;
    setup();
    render(row());
    expect(screen.queryByTestId('reading-row-panel')).toBeNull();
    expect(document.querySelectorAll('[data-panel]')).toHaveLength(0);
  });

  it('«Apri accanto» from the overview: no View Transition (its pieces would linger), one panel in the row, windows visible', () => {
    const start = vi.fn((update: () => void) => {
      update();
      return { finished: new Promise<void>(() => {}), ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), skipTransition: vi.fn() };
    });
    Object.defineProperty(document, 'startViewTransition', { configurable: true, writable: true, value: start });
    const { practiceId, actId } = s().addArticlesToPractice(null, L24, [withUrn('5'), withUrn('7')]);
    render(row());
    expect(windows()).toHaveLength(0);
    act(() => openPracticeWindow(practiceId, besideRefFor({ kind: 'article', actId, articleKey: practiceArticleKey(withUrn('7')) })));
    expect(start).not.toHaveBeenCalled();
    expect(document.documentElement).not.toHaveClass('vlx-practice-switching');
    expect(windows()).toHaveLength(1);
    expect(windows()[0]).toBeVisible();
    const panels = document.querySelectorAll('[data-panel]');
    expect(panels).toHaveLength(1);
    expect(screen.getByTestId('reading-row')).toContainElement(panels[0] as HTMLElement);
    expect(panel()).toContainElement(panels[0] as HTMLElement);
    Reflect.deleteProperty(document, 'startViewTransition');
  });

  it('«A margine» in a window hides the shared panel, its room to the windows, what it holds kept; ⌘. too; remembered (17/12)', () => {
    setup();
    render(row());
    const toggles = () => windows().map((w) => within(w).queryByRole('button', { name: 'A margine' }));
    expect(toggles().every(Boolean)).toBe(true);
    const widthOf = (el: HTMLElement) => parseFloat(el.style.width);
    const before = windows().map((w) => widthOf(w.closest<HTMLElement>('[style*="width"]') ?? w));
    expect(panel()).toBeVisible();
    fireEvent.click(toggles()[0]!);
    expect(panel()).not.toBeVisible();
    // Still there, its voices with it: a note being written in it is not lost.
    expect(panel().querySelector('[data-panel]')).not.toBeNull();
    for (const t of toggles()) expect(t).toHaveAttribute('aria-pressed', 'false');
    const after = windows().map((w) => widthOf(w.closest<HTMLElement>('[style*="width"]') ?? w));
    expect(before.every(Number.isFinite)).toBe(true);
    expect(after[0]).toBeGreaterThan(before[0]);
    expect(window.localStorage.getItem('lexcraft:a-margine-chiuso')).toBe('1');
    // A page loaded again reads it.
    act(() => _resetPanelClosedForTests());
    expect(panel()).not.toBeVisible();
    fireEvent.keyDown(window, { key: '.', metaKey: true });
    expect(panel()).toBeVisible();
    expect(window.localStorage.getItem('lexcraft:a-margine-chiuso')).toBeNull();
  });

  it('draws no «A margine» in the windows where the row has no room for the panel even open', () => {
    window.innerWidth = 800;
    setup();
    render(row());
    expect(windows().length).toBeGreaterThan(0);
    for (const w of windows()) expect(within(w).queryByRole('button', { name: 'A margine' })).toBeNull();
  });

  it('«Tutte le N» opens the whole index in the window, in the text\'s place, and «Torna all\'articolo» brings the text back (17/12)', async () => {
    setup();
    render(row());
    const active = windows()[1];
    const text = () => active.querySelector<HTMLElement>('[data-reading-column]')!;
    expect(text()).toBeVisible();
    fireEvent.click(within(panel()).getByRole('button', { name: 'Tutte le 3' }));
    expect(text()).not.toBeVisible();
    expect(within(active).getByTestId('caselaw-index')).toBeVisible();
    expect(within(active).getByTestId('caselaw-index')).toHaveAttribute('data-article', '7');
    // The narrow panel keeps its voice, saying where the index is: no index in it.
    expect(within(panel()).queryByTestId('caselaw-index')).toBeNull();
    expect(within(panel()).getByText('L’indice è aperto nella finestra, al posto del testo.')).toBeInTheDocument();
    fireEvent.click(within(active).getByRole('button', { name: 'Torna all’articolo' }));
    expect(text()).toBeVisible();
    expect(within(active).getByTestId('caselaw-index')).not.toBeVisible();
    // The focus goes back to the command that opened it, never the page.
    await waitFor(() => expect(within(panel()).getByRole('button', { name: 'Tutte le 3' })).toHaveFocus());
  });

  it('a window opened again shows its text: the index in its place is not remembered', () => {
    setup();
    const first = render(row());
    fireEvent.click(within(panel()).getByRole('button', { name: 'Tutte le 3' }));
    expect(windows()[1].querySelector<HTMLElement>('[data-reading-column]')).not.toBeVisible();
    first.unmount();
    render(row());
    expect(windows()[1].querySelector<HTMLElement>('[data-reading-column]')).toBeVisible();
  });

  it('a note asked for from the margin while the index is in the window brings the text back, once', async () => {
    const withNote = { ...withUrn('7'), article_text: 'Art. 7\n\nTesto 7. (1)\n\n------------\nAGGIORNAMENTO (1)\n Nota uno.\n' };
    const { practiceId, actId } = s().addArticlesToPractice(null, L24, [withUrn('5'), withNote]);
    for (const key of Object.keys(s().practiceRows)) s().setRowOpen(key, false);
    for (const a of [withUrn('5'), withNote]) s().openBeside(practiceId, besideRefFor({ kind: 'article', actId, articleKey: practiceArticleKey(a) }));
    render(row());
    const active = windows()[1];
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    fireEvent.click(within(panel()).getByRole('button', { name: 'Tutte le 3' }));
    expect(active.querySelector<HTMLElement>('[data-reading-column]')).not.toBeVisible();
    fireEvent.click(within(panel()).getByTitle('Vai alla nota'));
    await waitFor(() => expect(active.querySelector<HTMLElement>('[data-reading-column]')).toBeVisible());
    await waitFor(() => expect(scrolled).toHaveBeenCalled());
    // No loop: the frames stop.
    const frame = vi.spyOn(window, 'requestAnimationFrame');
    await new Promise((r) => setTimeout(r, 120));
    const after = frame.mock.calls.length;
    await new Promise((r) => setTimeout(r, 120));
    expect(frame.mock.calls.length - after).toBeLessThan(3);
  });
});
