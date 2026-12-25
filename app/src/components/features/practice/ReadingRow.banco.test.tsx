import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';

vi.mock('../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true, isDesktopViewport: () => true }));
vi.mock('../../../spike/variante', async (importOriginal) => ({ ...(await importOriginal<object>()), useVariante: () => 'b' }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: false }) }));
vi.mock('../../../services/legalFetch', () => ({ legalFetch: vi.fn() }));
vi.mock('../../../utils/actStructureCache', () => ({
  fetchActTree: () => Promise.resolve({ articles: [], metadata: { annexes: [] } }),
  fetchActRubriche: () => Promise.resolve({ rubriche: {}, abrogati: [], parts: [] }),
}));
// The real reader's contract with the window: it asks for the head's slots, and its toolbar draws the tools' tray in `tools`.
vi.mock('../search/ArticleTabContent', async () => {
  const { useActHeadSlots } = await import('./actHeadSlots');
  return {
    ArticleTabContent: ({ data, variant = 'row' }: { data: { norma_data: { numero_articolo: string } }; variant?: string }) => {
      const slots = useActHeadSlots();
      const hostBar = slots?.hostBar;
      useLayoutEffect(() => {
        hostBar?.(true);
        return () => hostBar?.(false);
      }, [hostBar]);
      return (
        <div data-testid="reader" data-variant={variant}>
          art. {data.norma_data.numero_articolo}
          {slots?.headStatus && createPortal('In vigore dal 1° aprile 2017', slots.headStatus)}
          {slots?.tools && createPortal(<button type="button">Evidenziatore</button>, slots.tools)}
        </div>
      );
    },
  };
});
vi.mock('../decisions/DecisionEntryView', () => ({ DecisionEntryView: () => <div data-testid="decision-reader" /> }));
vi.mock('../decisions/DecisionSearchTabView', () => ({ DecisionSearchTabView: () => <div /> }));
vi.mock('../workspace/LazyStudyMode', () => ({ LazyStudyMode: () => null }));

import { appStore } from '../../../store/useAppStore';
import { L24, article } from '../../../utils/__fixtures__/savedWorkspaces';
import { besideRefFor, practiceArticleKey } from '../../../utils/practice';
import { ReadingRow } from './ReadingRow';

const s = () => appStore.getState();
const row = () => <ReadingRow onViewPdf={vi.fn()} onCrossReference={vi.fn()} streaming={null} />;
const windows = () => screen.queryAllByTestId('reading-window');
const numbers = () => screen.getAllByTestId('reader').map((r) => r.textContent?.replace(/Evidenziatore/, '').trim());

/** One practice: art. 5, 7 and 9 of l. 24/2017, windows on the first two. */
function setup(open = 2) {
  const { practiceId, actId } = s().addArticlesToPractice(null, L24, [article(L24, '5'), article(L24, '7'), article(L24, '9')]);
  const refs = ['5', '7', '9'].map((n) => besideRefFor({ kind: 'article', actId, articleKey: practiceArticleKey(article(L24, n)) }));
  for (const key of Object.keys(s().practiceRows)) s().setRowOpen(key, false);
  refs.slice(0, open).forEach((ref) => s().openBeside(practiceId, ref));
  return { practiceId, actId, refs };
}

beforeEach(() => {
  window.innerWidth = 1500;
  appStore.setState({
    practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null,
    readingBackStack: [], windowFocusRequest: null, phoneReader: null, structureWindow: { blockId: null },
  });
});
afterEach(() => vi.restoreAllMocks());

describe('«Apri accanto» on the «lettura pulita» (ramo banco)', () => {
  it('has no index beside the windows, and no title bar: the row of commands is the one line over each text', () => {
    setup();
    render(row());
    expect(windows()).toHaveLength(2);
    expect(screen.getByTestId('reading-row-table')).toHaveAttribute('hidden');
    for (const win of windows()) {
      expect(win.querySelector('h3[data-page-title]')).toBeNull();
      expect(win.querySelectorAll('[data-banco-bar]')).toHaveLength(1);
      expect(within(win).getByRole('button', { name: /^Chiudi la finestra/ })).toBeInTheDocument();
      expect(within(win).getByRole('button', { name: 'Evidenziatore' }).closest('[data-head-tools]')).not.toBeNull();
      // The tools' tray and the version are the bar's: the window's own «Note» and «Glosse» are not drawn.
      expect(within(win).queryByRole('button', { name: 'Note' })).toBeNull();
    }
  });

  it('each window says its act over the text, and gives the reader a place for since when it is in force', () => {
    setup();
    render(row());
    for (const win of windows()) {
      expect(win.querySelector('[data-window-act] p')).toHaveTextContent(/^l\. 8 marzo 2017, n\. 24$/);
      expect(within(win).getByText('In vigore dal 1° aprile 2017').closest('[data-window-act]')).not.toBeNull();
    }
  });

  it('closing the last window gives the overview back', () => {
    setup(1);
    render(row());
    fireEvent.click(within(windows()[0]).getByRole('button', { name: /^Chiudi la finestra/ }));
    expect(windows()).toHaveLength(0);
    expect(screen.getByTestId('practice-column')).toHaveAttribute('data-layout', 'overview');
  });

  it('the stepper of a window changes that window\'s article in its place; the other stays', () => {
    const { practiceId, refs } = setup(2);
    render(row());
    expect(numbers()).toEqual(['art. 5', 'art. 7']);
    // art. 7 → art. 9 in the second window.
    fireEvent.click(within(windows()[1]).getByRole('button', { name: 'Art. 9' }));
    expect(s().practices[0].beside.map((b) => b.id)).toEqual([refs[0].id, refs[2].id]);
    expect(numbers()).toEqual(['art. 5', 'art. 9']);
    expect(windows()).toHaveLength(2);
    expect(practiceId).toBeTruthy();
    // And back, in the same place.
    fireEvent.click(within(windows()[1]).getByRole('button', { name: 'Art. 7' }));
    expect(numbers()).toEqual(['art. 5', 'art. 7']);
  });

  it('a decision window keeps its title and «Chiudi»: it has no row of commands', () => {
    const { practiceId } = setup(1);
    const REF = { corte: 'cassazione' as const, archivio: 'civile' as const, numero: 11111, anno: 2020 };
    const { decisionId } = s().openDecision(REF, { practiceId, beside: false, open: false });
    s().openBeside(practiceId, besideRefFor({ kind: 'decision', decisionId }));
    render(row());
    const [, decision] = windows();
    expect(decision.querySelector('[data-banco-bar]')).toBeNull();
    expect(decision.querySelector('h3[data-page-title]')).not.toBeNull();
  });
});
