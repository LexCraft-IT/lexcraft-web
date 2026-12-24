import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { FetchDecisionAnswer } from '../../types/decisions';

vi.mock('../../services/decisionService', () => ({ fetchDecision: vi.fn() }));
import { fetchDecision } from '../../services/decisionService';
import { appStore } from '../../store/useAppStore';
import { wrapCitationsInHtml } from '../../utils/citationMatcher';
import { wrapDecisionCitationsInHtml } from '../../utils/decisionCitationMatcher';
import { clearDecisionCache } from '../../utils/decisionFetchCache';
import { besideRefFor, decisionWindowId, practiceArticleKey, type Practice } from '../../utils/practice';
import { L24, article } from '../../utils/__fixtures__/savedWorkspaces';
import { DecisionPreviewDialog } from '../../components/features/decisions/DecisionPreviewDialog';
import { useCitationLinks } from '../useCitationLinks';
import { useDecisionLinks } from '../useDecisionLinks';

const NOW = new Date('2026-10-05T12:00:00Z');
const ORIGIN = { tabId: 'win-1', blockId: 'block-1', articleId: '1', label: 'Art. 1 c.c.' };
const HTML = wrapDecisionCitationsInHtml(
  wrapCitationsInHtml('<p>Vedi l\'art. 2043 c.c. e Cass. civ., <mark>sez. III</mark>, n. 12789/2022 per il danno.</p>'),
  { now: NOW },
);
const REFERENCE = { corte: 'cassazione', archivio: 'civile', numero: 12789, anno: 2022, sezione: 'III' };

function Host({ html = HTML, besideId = 'win-1', origin }: { html?: string; besideId?: string; origin?: typeof ORIGIN }) {
  const ref = useRef<HTMLDivElement>(null);
  const { links, dialogProps } = useDecisionLinks({ besideId });
  useCitationLinks(ref, { origin, decisions: links });
  return (
    <>
      <div ref={ref} data-testid="host" dangerouslySetInnerHTML={{ __html: html }} />
      <DecisionPreviewDialog {...dialogProps} openLabel="Apri accanto" />
    </>
  );
}

const parts = () => [...screen.getByTestId('host').querySelectorAll('.decision-cite')];
const s = () => appStore.getState();

const found = (): FetchDecisionAnswer => ({
  esito: 'trovata',
  identita: { corte: 'cassazione', archivio: 'civile', numero: 12789, anno: 2022 },
  attributi: { sezione: 'III', tipo: 'ordinanza', data_deposito: '2022-05-20' },
  testo: { epigrafe: 'REPUBBLICA ITALIANA\nLA CORTE SUPREMA\n\nsul ricorso proposto da una società' },
  fonte: { nome: 'Italgiure' },
  avvisi: [],
});

const pushReadingBack = vi.fn();
const openDecision = vi.fn(() => ({ practiceId: 'p', decisionId: 'd' }));
const originalPush = appStore.getState().pushReadingBack;
const originalOpen = appStore.getState().openDecision;
const mocked = vi.mocked(fetchDecision);

beforeEach(() => {
  pushReadingBack.mockClear();
  openDecision.mockClear();
  mocked.mockReset();
  clearDecisionCache();
  appStore.setState({ pushReadingBack, openDecision } as never);
});
afterEach(() => appStore.setState({ pushReadingBack: originalPush, openDecision: originalOpen }));

describe('a click on a decision cited in a text (the owners, 12/12: nothing on hover, a preview on click)', () => {
  const openBeside = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Apri accanto' }));
  };

  it('nothing on hover: no request, no preview', async () => {
    mocked.mockResolvedValue(found());
    render(<Host origin={ORIGIN} />);
    fireEvent.mouseEnter(parts()[0]);
    fireEvent.mouseOver(parts()[0]);
    await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
    expect(mocked).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('a click shows the preview at once and opens nothing; «Apri accanto» records the way back, then opens beside', async () => {
    mocked.mockResolvedValue(found());
    render(<Host origin={ORIGIN} />);
    fireEvent.click(parts()[0]);
    expect(openDecision).not.toHaveBeenCalled();
    expect(await screen.findByText(/LA CORTE SUPREMA/)).toBeInTheDocument();
    expect(mocked).toHaveBeenCalledTimes(1);
    await openBeside();
    expect(pushReadingBack).toHaveBeenCalledExactlyOnceWith(ORIGIN);
    expect(openDecision).toHaveBeenCalledExactlyOnceWith(REFERENCE, { fromLink: true, besideId: 'win-1' });
    expect(pushReadingBack.mock.invocationCallOrder[0]).toBeLessThan(openDecision.mock.invocationCallOrder[0]);
  });

  it('⌘/Ctrl-click opens at once, as the link did before', () => {
    render(<Host origin={ORIGIN} />);
    fireEvent.click(parts()[0], { metaKey: true });
    expect(openDecision).toHaveBeenCalledExactlyOnceWith(REFERENCE, { fromLink: true, besideId: 'win-1' });
    expect(pushReadingBack).toHaveBeenCalledExactlyOnceWith(ORIGIN);
  });

  it('answers on any segment of a citation a highlight cut', () => {
    render(<Host origin={ORIGIN} />);
    expect(parts().length).toBeGreaterThan(1);
    fireEvent.click(parts()[1], { ctrlKey: true });
    expect(openDecision).toHaveBeenCalledExactlyOnceWith(REFERENCE, { fromLink: true, besideId: 'win-1' });
  });

  it('records nothing without an origin, and a click on the plain text or on a norm opens no decision', () => {
    render(<Host />);
    fireEvent.click(parts()[0], { metaKey: true });
    expect(pushReadingBack).not.toHaveBeenCalled();
    expect(openDecision).toHaveBeenCalledTimes(1);
    openDecision.mockClear();
    fireEvent.click(screen.getByTestId('host').querySelector('.citation-hover')!, { metaKey: true });
    fireEvent.click(screen.getByText(/Vedi l/));
    expect(openDecision).not.toHaveBeenCalled();
  });

  it('does nothing for an address that does not read', () => {
    render(<Host html={'<p><span class="decision-cite" data-decision-path="/sentenze/nowhere/1/2020" data-cache-key="x">Cass. n. 1/2020</span></p>'} origin={ORIGIN} />);
    fireEvent.click(parts()[0]);
    fireEvent.click(parts()[0], { metaKey: true });
    expect(openDecision).not.toHaveBeenCalled();
    expect(pushReadingBack).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says how many decisions an ambiguous reference holds', async () => {
    const candidate = { identita: { corte: 'cassazione', archivio: 'civile', numero: 12789, anno: 2022 }, attributi: {} };
    mocked.mockResolvedValue({ esito: 'ambigua', candidati: [candidate, candidate, candidate] } as unknown as FetchDecisionAnswer);
    render(<Host />);
    fireEvent.click(parts()[0]);
    expect(await screen.findByText(/Con questi estremi esistono 3 decisioni/)).toBeInTheDocument();
  });

  it('says plainly when the source is down', async () => {
    mocked.mockResolvedValue({ esito: 'fonte_non_raggiungibile', fonte: 'cassazione' });
    render(<Host />);
    fireEvent.click(parts()[0]);
    expect(await screen.findByText(/L’archivio della Cassazione non risponde/)).toBeInTheDocument();
  });

  it('Esc closes the preview and opens nothing', async () => {
    mocked.mockResolvedValue(found());
    render(<Host origin={ORIGIN} />);
    fireEvent.click(parts()[0]);
    await screen.findByRole('button', { name: 'Apri accanto' });
    fireEvent.keyDown(document, { key: 'Escape' });
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
    expect(screen.queryByRole('button', { name: 'Apri accanto' })).toBeNull();
    expect(openDecision).not.toHaveBeenCalled();
  });
});

describe('the decision opens by the store’s own rules', () => {
  let savedMatchMedia: typeof window.matchMedia;
  const viewport = (desktop: boolean) => {
    window.matchMedia = ((query: string) => ({
      matches: desktop, media: query, onchange: null, addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  };
  const practice = (id: string): Practice => s().practices.find((p) => p.id === id) as Practice;

  beforeEach(() => {
    savedMatchMedia = window.matchMedia;
    appStore.setState({
      pushReadingBack: originalPush, openDecision: originalOpen,
      practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null,
      practiceNotice: null, readingBackStack: [], windowFocusRequest: null, phoneReader: null,
    });
  });
  afterEach(() => { window.matchMedia = savedMatchMedia; });

  it('desktop: beside the window the text is read in, which is kept; the way back names it', () => {
    viewport(true);
    const { practiceId, actId } = s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    const asker = besideRefFor({ kind: 'article', actId, articleKey: practiceArticleKey(article(L24, '5')) });
    s().openBeside(practiceId, asker);
    const origin = { tabId: asker.id, blockId: actId, articleId: '5', articleKey: practiceArticleKey(article(L24, '5')), label: 'art. 5 l. 24/2017' };
    render(<Host besideId={asker.id} origin={origin} />);
    fireEvent.click(parts()[0], { metaKey: true });
    const windows = practice(practiceId).beside.map((b) => b.id);
    expect(windows).toHaveLength(2);
    expect(windows[0]).toBe(asker.id);
    expect(windows[1]).toBe(decisionWindowId(practice(practiceId).decisions[0].id));
    expect(s().readingBackStack).toHaveLength(1);
    expect(s().readingBackStack[0].practiceId).toBe(practiceId);
  });

  it('phone: the full-screen reader, no window', () => {
    viewport(false);
    const { practiceId } = s().addArticlesToPractice(null, L24, [article(L24, '5')]);
    render(<Host besideId={practiceId} />);
    fireEvent.click(parts()[0], { metaKey: true });
    expect(practice(practiceId).beside).toEqual([]);
    expect(s().phoneReader).toEqual({
      practiceId,
      ref: besideRefFor({ kind: 'decision', decisionId: practice(practiceId).decisions[0].id }),
    });
  });
});
