import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useRef } from 'react';
import { MemoryRouter } from 'react-router-dom';

const env = vi.hoisted(() => ({
  desktop: true,
  lines: [] as unknown[],
  /** The stream's lines for a request, or 'fail' for a refused one; else `lines`. */
  stream: null as null | ((params: Record<string, unknown>) => unknown[] | 'fail' | { status: number; error: string; [field: string]: string | number }),
  /** Every request's params, in order. */
  requests: [] as Array<Record<string, unknown>>,
  /** `/fetch_tree`'s answer (the annex auto-switch reads it); null answers 500. */
  tree: null as unknown,
  /** The article a reader's citation link names. */
  jumpTo: '',
  /** A stream that stays open after its lines until the request is aborted (a long search the user stops). */
  hold: false,
  held: null as null | { signal?: AbortSignal | null },
  annex: { MAX_MAIN_ARTICLES: 50, MIN_ANNEX_ARTICLES: 10, TOAST_DURATION: 3000, ENABLED: false, AUTO_CONFIRM: true },
}));

vi.mock('../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => env.desktop, isDesktopViewport: () => env.desktop }));
vi.mock('../../../config/annexConfig', () => ({ ANNEX_AUTO_SWITCH_CONFIG: env.annex }));
vi.mock('./ArticleTabContent', () => ({
  ArticleTabContent: ({ data, onCrossReferenceNavigate }: {
    data: { norma_data: { numero_articolo: string; allegato?: string; data_versione?: string } };
    onCrossReferenceNavigate?: (article: string, normaData: unknown) => void;
  }) => {
    const n = data.norma_data;
    const name = `art. ${n.allegato ? `All. ${n.allegato} ` : ''}${n.numero_articolo}${n.data_versione ? ` al ${n.data_versione}` : ''}`;
    return (
      <>
        <div data-testid="reader">{name}</div>
        <button type="button" onClick={() => onCrossReferenceNavigate?.(env.jumpTo, n)}>Citazione in {name}</button>
      </>
    );
  },
}));
vi.mock('./TreeViewPanel', () => ({ TreeViewPanel: () => null }));
vi.mock('../workspace/ArticleNavigation', () => ({ ArticleNavigation: () => null }));
vi.mock('../workspace/LazyStudyMode', () => ({ LazyStudyMode: () => null }));
vi.mock('../../../utils/actStructureCache', () => ({
  fetchActTree: () => Promise.resolve([]),
  fetchActRubriche: () => Promise.resolve({}),
}));
vi.mock('../decisions/DecisionEntryView', () => ({
  DecisionEntryView: ({ reference }: { reference: { numero: number } }) => <div data-testid="decision-reader">n. {reference.numero}</div>,
}));
// A topic search's list: one decision, opened as `DecisionLink` opens it (beside the list's window).
vi.mock('../decisions/DecisionSearchTabView', async () => {
  const { appStore: store } = await import('../../../store/useAppStore');
  return {
    DecisionSearchTabView: ({ tabId }: { tabId: string }) => (
      <button type="button" data-testid="topic-list" onClick={() => store.getState().openDecision({ corte: 'cassazione', archivio: 'civile', numero: 12345, anno: 2020 }, { fromLink: true, besideId: tabId })}>
        Cass. civ., n. 12345/2020
      </button>
    ),
  };
});
vi.mock('../../../services/historyService', () => ({ addToHistory: vi.fn().mockResolvedValue(undefined), getHistory: vi.fn().mockResolvedValue([]) }));
vi.mock('../../../services/legalFetch', () => ({
  legalFetch: async (path: string, init?: RequestInit) => {
    if (path === '/fetch_tree') return env.tree ? new Response(JSON.stringify(env.tree)) : new Response('', { status: 500 });
    const params = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : {};
    env.requests.push(params);
    const lines = env.stream ? env.stream(params) : env.lines;
    if (lines === 'fail') return new Response('', { status: 500 });
    if (!Array.isArray(lines)) { const { status, ...body } = lines; return new Response(JSON.stringify(body), { status }); }
    if (env.hold) {
      const encoder = new TextEncoder();
      env.held = { signal: init?.signal };
      return new Response(new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(lines.map((l) => JSON.stringify(l)).join('\n') + '\n'));
          // As a real fetch does: aborting the request fails the read.
          init?.signal?.addEventListener('abort', () => controller.error(new DOMException('The operation was aborted.', 'AbortError')));
        },
      }));
    }
    return new Response(lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  },
}));

import { appStore } from '../../../store/useAppStore';
import { SearchPanel } from './SearchPanel';
import { actKeyOf } from '../dossier/dossierLayout';
import { searchesIntoOnePractice } from '../dossier/openInPractice';
import { computeNormaGroups } from '../dossier/dossierUtils';
import { WORKSPACE_AREA_ID } from '../../../utils/workspaceOrigin';
import { besideRefFor, practiceArticleKey, searchTableLabel } from '../../../utils/practice';
import type { Dossier } from '../../../types';
import { notificationStore, resetNotifications } from '../../ui/notifications/notifications';
import { SearchLoadingChip } from './SearchLoadingChip';

const s = () => appStore.getState();
const CC = { tipo_atto: 'codice civile', data: '1942-03-16', numero_atto: '262', url: 'urn:nir:stato:regio.decreto:1942-03-16;262' };
const ccArticle = (n: string) => ({ article_text: `Art. ${n}\nTesto ${n}.`, norma_data: { ...CC, numero_articolo: n } });
const params = (article: string) => ({ act_type: 'codice civile', act_number: '', date: '', article, version: 'vigente' as const });
const REF = { corte: 'cassazione' as const, archivio: 'civile' as const, numero: 99999, anno: 2024 };

const panel = () => render(<MemoryRouter><SearchPanel /></MemoryRouter>);
const readers = () => screen.queryAllByTestId('reader').map((el) => el.textContent);

beforeEach(() => {
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
  env.desktop = true;
  env.lines = [];
  env.stream = null;
  env.requests = [];
  env.tree = null;
  env.jumpTo = '';
  env.hold = false;
  env.held = null;
  env.annex.ENABLED = false;
  resetNotifications();
  appStore.setState({
    practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null,
    practiceNotice: null, searchTrigger: null, searchQueue: [], pendingDecision: null,
    readingBackStack: [], commandPaletteOpen: false, structureWindow: { blockId: null },
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe.each([
  ['the desktop', true],
  ['a phone (390 px)', false],
])('SearchPanel with the practices, on %s', (_name, desktop) => {
  beforeEach(() => { env.desktop = desktop; });

  it('a one-article search lands in the active practice and opens its row', async () => {
    const p = s().createPractice('Responsabilità');
    env.lines = [ccArticle('2043')];
    panel();
    act(() => { s().triggerSearch(params('2043')); });
    await waitFor(() => expect(readers()).toEqual(['art. 2043']));
    expect(s().practices.map((x) => x.id)).toEqual([p]);
    expect(s().practices[0].acts[0].articles).toHaveLength(1);
  });

  it(`a decision from the palette, a massima or the address enters «Giurisprudenza» once and opens ${desktop ? 'beside, once' : 'full screen, once'}`, async () => {
    const p = s().createPractice('Responsabilità');
    panel();
    act(() => { s().openDecision(REF, { fromLink: true }); });                         // the palette
    act(() => { s().openDecision(REF, { fromLink: true, besideId: p }); });     // a massima in a row of the table
    act(() => { s().requestOpenDecision(REF); });                     // the address
    await waitFor(() => expect(s().pendingDecision).toBeNull());
    expect(await screen.findAllByTestId('decision-reader')).toHaveLength(1);
    expect(s().practices[0].decisions).toHaveLength(1);
    // On the desktop a window shows it and its row folds; on a phone the full-screen reader does, in
    // the column's place, and «‹ Pratica» gives the column back (T19).
    expect(s().practices[0].beside).toHaveLength(desktop ? 1 : 0);
    expect(screen.queryAllByTestId('reading-window')).toHaveLength(desktop ? 1 : 0);
    expect(screen.queryAllByTestId('reading-full-screen')).toHaveLength(desktop ? 0 : 1);
    if (desktop) {
      expect(screen.getByRole('heading', { name: 'Giurisprudenza (1)' })).toBeInTheDocument();
    } else {
      expect(screen.queryByRole('heading', { name: 'Giurisprudenza (1)' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Ricerca' }));
      expect(screen.getByRole('heading', { name: 'Giurisprudenza (1)' })).toBeInTheDocument();
      expect(screen.queryByTestId('decision-reader')).toBeNull();
    }
  });

  it(desktop
    ? 'a topic search from the palette opens a window; a decision opened from it enters «Giurisprudenza» beside it'
    : 'a topic search from the palette opens full screen; a decision opened from its list replaces it there and enters «Giurisprudenza»', async () => {
    s().createPractice('Responsabilità');
    panel();
    act(() => { s().openTopicSearch({ tema: 'danno' }, 'Tema: danno'); });
    const place = await screen.findByRole('region', { name: desktop ? 'Tema: danno' : 'Ricerca per tema' });
    fireEvent.click(within(place).getByRole('button', { name: 'Cass. civ., n. 12345/2020' }));
    expect(await screen.findByTestId('decision-reader')).toHaveTextContent('n. 12345');
    expect(s().practices[0].decisions.map((d) => d.reference.numero)).toEqual([12345]);
    // The search is not a source: it stays a search. On the desktop the decision is a window beside
    // it (the search asked, so it is not the one replaced); on a phone it replaces the search in the
    // reader, and the desktop's windows are never touched (T19).
    expect(s().practices[0].beside.map((b) => b.kind)).toEqual(desktop ? ['decision-search', 'decision'] : []);
    if (!desktop) {
      expect(s().phoneReader?.ref.kind).toBe('decision');
      expect(screen.queryByTestId('topic-list')).toBeNull();
    }
  });
});

describe('SearchPanel with the practices: where a search lands (spec §5.1)', () => {
  it('a search with no practice creates one named «Ricerca del …» today (LC68)', async () => {
    env.lines = [ccArticle('2043')];
    panel();
    act(() => { s().triggerSearch(params('2043')); });
    await waitFor(() => expect(s().practices).toHaveLength(1));
    expect(s().practices[0].label).toBe(searchTableLabel(new Date()));
    expect(s().activePracticeId).toBe(s().practices[0].id);
  });

  it('a range opens the first row of a new act and leaves the others closed', async () => {
    s().createPractice('P');
    env.lines = [ccArticle('1'), ccArticle('2'), ccArticle('3')];
    panel();
    act(() => { s().triggerSearch(params('1-3')); });
    await waitFor(() => expect(s().practices[0].acts[0]?.articles).toHaveLength(3));
    await waitFor(() => expect(readers()).toEqual(['art. 1']));
  });

  it('a dossier\'s search (targetPracticeId) lands in that practice and opens no row', async () => {
    const target = s().createPractice('Dossier', { custom: true });
    s().createPractice('Altra');
    env.lines = [ccArticle('2043')];
    panel();
    act(() => { s().triggerSearch({ ...params('2043'), targetPracticeId: target, tabLabel: 'Dossier' }); });
    await waitFor(() => expect(s().practices.find((p) => p.id === target)?.acts).toHaveLength(1));
    expect(s().practiceRows).toEqual({});
  });

  it('«Apri l\'indice e sfoglia» drops the act on the active practice (no tab)', async () => {
    const p = s().createPractice('P');
    act(() => { s().addActIndexToPractice(p, { tipo_atto: 'codice civile', numero_atto: '262', data: '1942-03-16' }); });
    expect(s().practices[0].acts.map((a) => a.key)).toEqual([actKeyOf({ tipo_atto: 'codice civile' })]);
  });

  it('a citation jump from a row, then the back control, reveals the row left', async () => {
    // Two articles: one alone is the simple reading (LC28), whose row does not close.
    env.lines = [ccArticle('2043'), ccArticle('2044')];
    panel();
    act(() => { s().triggerSearch(params('2043-2044')); });
    await waitFor(() => expect(readers()).toEqual(['art. 2043']));
    const { id: practiceId, acts } = s().practices[0];
    act(() => {
      s().pushReadingBack({ tabId: practiceId, blockId: acts[0].id, articleId: '2043', label: 'art. 2043 c.c.' });
      s().setRowOpen(Object.keys(s().practiceRows)[0], false);
    });
    expect(readers()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Torna a art. 2043 c.c.' }));
    await waitFor(() => expect(readers()).toEqual(['art. 2043']));
  });
});

// A decree asked for as the palette asks (the year only), answered with its full date.
const DLGS = { tipo_atto: 'decreto legislativo', data: '2008-04-09', numero_atto: '81', url: 'urn:nir:stato:decreto.legislativo:2008-04-09;81' };
const dlgsArticle = (n: string, allegato?: string) => ({
  article_text: `Art. ${n}\nTesto ${n}.`, norma_data: { ...DLGS, numero_articolo: n, ...(allegato ? { allegato } : {}) },
});
const dlgsParams = (article: string) => ({ act_type: 'decreto legislativo', act_number: '81', date: '2008', article, version: 'vigente' as const });
const rowNames = () => s().practices[0].acts.flatMap((a) => a.articles.map((x) =>
  `${x.norma_data.allegato ? `All. ${x.norma_data.allegato} ` : ''}${x.norma_data.numero_articolo}${x.norma_data.data_versione ? ` al ${x.norma_data.data_versione}` : ''}`));

describe('SearchPanel with the practices: the annex auto-switch (spec §5.2)', () => {
  beforeEach(() => {
    env.annex.ENABLED = true;
    // the body holds three articles; Allegato 2 holds the one asked for
    env.tree = { metadata: { annexes: [
      { number: null, label: 'Testo', article_count: 3, article_numbers: ['1', '2', '3'] },
      { number: '2', label: 'Allegato 2', article_count: 20, article_numbers: ['5', '6'] },
    ] } };
  });

  it('removes the stray row the first search created, once the annex\'s article has landed; a row it did not create stays', async () => {
    const p = s().createPractice('P');
    s().addArticlesToPractice(p, DLGS, [dlgsArticle('1')]);
    env.stream = (params) => (params.annex === '2' ? [dlgsArticle('5', '2')] : [dlgsArticle('5')]);
    panel();
    act(() => { s().triggerSearch(dlgsParams('5')); });
    await waitFor(() => expect(env.requests.some((r) => r.annex === '2')).toBe(true));
    await waitFor(() => expect(rowNames()).toEqual(['1', 'All. 2 5']));
    expect(s().practices).toHaveLength(1);
  });

  it('names an article that is not in its act, and offers no «Riprova» (T172, C1)', async () => {
    s().createPractice('P');
    env.stream = () => ({ status: 404, error: 'Articolo 20433 non presente in codice civile 1942-03-16, n. 262' });
    panel();
    act(() => { s().triggerSearch(params('20433')); });
    expect(await screen.findByText('Il codice civile non ha un art. 20433')).toBeInTheDocument();
    expect(screen.queryByText(/1942-03-16/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Riprova' })).toBeNull();
  });

  it('offers the nearest article and the way back to the search (rifinitura 2, C1)', async () => {
    s().createPractice('P');
    env.stream = (request) => (request.article === '20433'
      ? { status: 404, code: 'article_not_in_act', error: 'x', last_article: '2969', nearest_article: '2043' }
      : [ccArticle(String(request.article))]);
    panel();
    act(() => { s().triggerSearch(params('20433')); });
    expect(await screen.findByText('L’ultimo articolo è il 2969. Controlla il numero.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Correggi la ricerca' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Apri l’art. 2043' }));
    await waitFor(() => expect(env.requests.some((r) => r.article === '2043')).toBe(true));
    await waitFor(() => expect(screen.queryByText('Il codice civile non ha un art. 20433')).toBeNull());
  });

  it('a failed annex search leaves the act as it was before, not empty', async () => {
    s().createPractice('P');
    env.stream = (params) => (params.annex === '2' ? 'fail' : [dlgsArticle('5')]);
    panel();
    act(() => { s().triggerSearch(dlgsParams('5')); });
    await waitFor(() => expect(env.requests.some((r) => r.annex === '2')).toBe(true));
    expect(await screen.findByText('La fonte non risponde')).toBeInTheDocument();
    expect(rowNames()).toEqual(['5']);
  });
});

describe('SearchPanel with the practices: a citation jump (spec §3.2, T2)', () => {
  const pastArticle = (n: string) => ({ ...ccArticle(n), norma_data: { ...CC, numero_articolo: n, versione: 'vigente', data_versione: '2007-12-29' } });

  it('to an article of the act already on the table: its row is revealed in place, nothing is searched', async () => {
    const p = s().createPractice('P');
    const { actId } = s().addArticlesToPractice(p, CC, [ccArticle('2043'), ccArticle('1218')], { reveal: 'first' });
    expect(actId).toBeTruthy();
    env.jumpTo = '1218';
    panel();
    await waitFor(() => expect(readers()).toEqual(['art. 2043']));
    fireEvent.click(screen.getByRole('button', { name: 'Citazione in art. 2043' }));
    // A5: the act reads one article at a time on a computer: the one jumped to; art. 2043 waits in the chips «Aperti».
    await waitFor(() => expect(readers()).toEqual(['art. 1218']));
    expect(env.requests).toEqual([]);
  });

  it('from a text in force to an article the act holds only as a past text: the text in force is loaded as a new row', async () => {
    const p = s().createPractice('P');
    s().addArticlesToPractice(p, CC, [ccArticle('2043'), pastArticle('1218')], { reveal: 'first' });
    env.jumpTo = '1218';
    env.lines = [ccArticle('1218')];
    panel();
    await waitFor(() => expect(readers()).toEqual(['art. 2043']));
    fireEvent.click(screen.getByRole('button', { name: 'Citazione in art. 2043' }));
    // A5: the act reads one article at a time on a computer: the one jumped to; art. 2043 waits in the chips «Aperti».
    await waitFor(() => expect(readers()).toEqual(['art. 1218']));
    expect(env.requests).toEqual([expect.objectContaining({ article: '1218', version: 'vigente' })]);
    expect(rowNames().sort()).toEqual(['1218', '1218 al 2007-12-29', '2043']);
  });
});

describe('SearchPanel with the practices: «Apri tutto» streamed through (spec §5.1, D15)', () => {
  it('the texts in force and a past text of one act land as rows of that act in the dossier\'s practice, none opened', async () => {
    const dossier: Dossier = {
      id: 'd1', title: 'Ricorso Rossi', createdAt: '2026-10-04T08:00:00Z', tags: [],
      items: [
        { id: 'a', type: 'norma', addedAt: '', data: { tipo_atto: 'codice civile', numero_atto: '262', data: '1942-03-16', numero_articolo: '2043' } },
        { id: 'b', type: 'norma', addedAt: '', data: { tipo_atto: 'codice civile', numero_atto: '262', data: '1942-03-16', numero_articolo: '1284', versione: 'vigente', data_versione: '2007-12-29' } },
      ],
    };
    s().createPractice('Altra');
    env.stream = (params) => (params.version_date
      ? [{ ...ccArticle(String(params.article)), norma_data: { ...CC, numero_articolo: String(params.article), versione: 'vigente', data_versione: params.version_date } }]
      : [ccArticle(String(params.article))]);
    panel();
    act(() => { s().triggerMultiSearch(searchesIntoOnePractice(dossier, computeNormaGroups(dossier.items), true)); });
    const practiceId = s().activePracticeId as string;
    await waitFor(() => expect(env.requests).toHaveLength(2));
    await waitFor(() => expect(s().practices.find((p) => p.id === practiceId)?.acts[0]?.articles).toHaveLength(2));
    const held = s().practices.find((p) => p.id === practiceId)!;
    expect(held.acts).toHaveLength(1);
    expect(held.acts[0].articles.map((a) => `${a.norma_data.numero_articolo}|${a.norma_data.data_versione ?? ''}`).sort())
      .toEqual(['1284|2007-12-29', '2043|']);
    expect(s().practiceRows).toEqual({});
    expect(s().practices.find((p) => p.label === 'Altra')?.acts).toEqual([]);
  });
});

describe('SearchPanel with the practices: the rest of the review (round 1)', () => {
  it('a closed target is warned once per search, not once per article', async () => {
    const gone = s().createPractice('Chiusa');
    s().createPractice('Attiva');
    s().closePractice(gone);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    env.lines = [ccArticle('1'), ccArticle('2'), ccArticle('3')];
    panel();
    act(() => { s().triggerSearch({ ...params('1-3'), targetPracticeId: gone }); });
    await waitFor(() => expect(s().practices[0].acts[0]?.articles).toHaveLength(3));
    expect(warn.mock.calls.filter(([message]) => String(message).includes('is not open'))).toHaveLength(1);
  });

  it('a topic search opens the phone\'s full-screen reader, beside nothing; «Pratica» gives the column back', async () => {
    env.desktop = false;
    const p = s().createPractice('P');
    s().addArticlesToPractice(p, CC, [ccArticle('2043')]);
    panel();
    await screen.findByTestId('practice-column');
    act(() => { s().openTopicSearch({ tema: 'danno' }, 'Tema: danno'); });
    const reader = await screen.findByTestId('reading-full-screen');
    expect(within(reader).getByTestId('topic-list')).toBeInTheDocument();
    expect(screen.queryByTestId('practice-column')).toBeNull();
    expect(s().practices[0].beside).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Ricerca' }));
    expect(await screen.findByTestId('practice-column')).toBeInTheDocument();
    expect(s().phoneReader).toBeNull();
  });

  it('a decision opened from practice B\'s topic window enters B, while A holds the same topic', async () => {
    const a = s().createPractice('A');
    s().openTopicSearch({ tema: 'danno' }, 'Tema: danno');
    const b = s().createPractice('B');
    s().openTopicSearch({ tema: 'danno' }, 'Tema: danno');
    panel();
    const window_ = await screen.findByRole('region', { name: 'Tema: danno' });
    fireEvent.click(within(window_).getByRole('button', { name: 'Cass. civ., n. 12345/2020' }));
    expect(s().practices.find((p) => p.id === b)?.decisions).toHaveLength(1);
    expect(s().practices.find((p) => p.id === a)?.decisions).toEqual([]);
    expect(s().activePracticeId).toBe(b);
  });

  // LC21: the bar is a row above the workspace, in the flow; it covers nothing, so the room it asks is 0.
  it('draws no bar of practices: the Ricerca is one reading bench of the session (LC60)', async () => {
    const p = s().createPractice('P');
    s().addArticlesToPractice(p, CC, [ccArticle('2043')]);
    s().createPractice('Altra', { activate: false });
    panel();
    const column = await screen.findByTestId('practice-column');
    expect(screen.queryByRole('navigation', { name: 'Pratiche' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nuova pratica' })).toBeNull();
    expect(document.getElementById(WORKSPACE_AREA_ID)?.contains(column)).toBe(true);
  });

  it('the migration\'s notice survives a change of breakpoint until it is closed', async () => {
    s().createPractice('P');
    appStore.setState({ practiceNotice: 'Una ricerca per tema non è stata riaperta: «Tema: danno». Puoi rifarla dalla barra di ricerca.' });
    const { rerender } = panel();
    expect(await screen.findByText(/Una ricerca per tema non è stata riaperta/)).toBeInTheDocument();
    env.desktop = false;
    rerender(<MemoryRouter><SearchPanel /></MemoryRouter>);
    await screen.findByTestId('practice-phone-view');
    expect(screen.getByText(/Una ricerca per tema non è stata riaperta/)).toBeInTheDocument();
    expect(s().practiceNotice).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi notifica' }));
    await waitFor(() => expect(screen.queryByText(/Una ricerca per tema non è stata riaperta/)).toBeNull());
  });

  it('going back reveals the row and empties the stack', async () => {
    env.lines = [ccArticle('2043')];
    panel();
    act(() => { s().triggerSearch(params('2043')); });
    await waitFor(() => expect(readers()).toEqual(['art. 2043']));
    const { id: practiceId, acts } = s().practices[0];
    act(() => { s().pushReadingBack({ tabId: practiceId, blockId: acts[0].id, articleId: '2043', label: 'art. 2043 c.c.' }); });
    fireEvent.click(screen.getByRole('button', { name: 'Torna a art. 2043 c.c.' }));
    await waitFor(() => expect(s().readingBackStack).toEqual([]));
  });
});

describe('SearchPanel with the practices: the phone\'s full-screen reader (spec §4.5, §6.3, §8)', () => {
  beforeEach(() => { env.desktop = false; });
  const refOf = (actId: string, n: string) => besideRefFor({ kind: 'article', actId, articleKey: practiceArticleKey(ccArticle(n)) });

  it('a norm cited in the reader\'s text that the act already holds replaces the subject in the reader', async () => {
    const p = s().createPractice('P');
    const { actId } = s().addArticlesToPractice(p, CC, [ccArticle('2043'), ccArticle('1218')]);
    env.jumpTo = '1218';
    panel();
    await screen.findByTestId('practice-phone-view');
    act(() => { s().openPhoneReader(p, refOf(actId, '2043')); });
    const reader = await screen.findByTestId('reading-full-screen');
    fireEvent.click(within(reader).getByRole('button', { name: 'Citazione in art. 2043' }));
    await waitFor(() => expect(readers()).toEqual(['art. 1218']));
    expect(s().phoneReader).toEqual({ practiceId: p, ref: refOf(actId, '1218') });
    expect(s().practices[0].beside).toEqual([]);
    expect(env.requests).toEqual([]);
  });

  it('a norm cited in the reader that the act does not hold is searched, lands in the practice and opens in the reader', async () => {
    const p = s().createPractice('P');
    const { actId } = s().addArticlesToPractice(p, CC, [ccArticle('2043')]);
    env.jumpTo = '1218';
    env.lines = [ccArticle('1218')];
    panel();
    await screen.findByTestId('practice-phone-view');
    act(() => { s().openPhoneReader(p, refOf(actId, '2043')); });
    const reader = await screen.findByTestId('reading-full-screen');
    fireEvent.click(within(reader).getByRole('button', { name: 'Citazione in art. 2043' }));
    await waitFor(() => expect(s().practices[0].acts[0].articles).toHaveLength(2));
    await waitFor(() => expect(readers()).toEqual(['art. 1218']));
    expect(s().phoneReader).toEqual({ practiceId: p, ref: refOf(actId, '1218') });
    expect(s().practices[0].beside).toEqual([]);
  });

  it('a search result that reveals a row shows the table, not the reader', async () => {
    const p = s().createPractice('P');
    const { actId } = s().addArticlesToPractice(p, CC, [ccArticle('2043')]);
    env.lines = [ccArticle('1218')];
    panel();
    await screen.findByTestId('practice-phone-view');
    act(() => { s().openPhoneReader(p, refOf(actId, '2043')); });
    await screen.findByTestId('reading-full-screen');
    act(() => { s().triggerSearch(params('1218')); });
    await waitFor(() => expect(screen.queryByTestId('reading-full-screen')).toBeNull());
    expect(await screen.findByTestId('practice-column')).toBeInTheDocument();
    await waitFor(() => expect(readers()).toEqual(['art. 1218']));
    expect(s().phoneReader).toBeNull();
  });

  it('the dossier\'s «Apri tutto» (a new practice made active) shows that practice\'s table, not the old reader', async () => {
    const p = s().createPractice('Vecchia');
    const { actId } = s().addArticlesToPractice(p, CC, [ccArticle('2043')]);
    const dossier: Dossier = {
      id: 'd1', title: 'Ricorso Rossi', createdAt: '2026-10-04T08:00:00Z', tags: [],
      items: [{ id: 'a', type: 'norma', addedAt: '', data: { tipo_atto: 'codice civile', numero_atto: '262', data: '1942-03-16', numero_articolo: '1284' } }],
    };
    env.stream = (request) => [ccArticle(String(request.article))];
    panel();
    await screen.findByTestId('practice-phone-view');
    act(() => { s().openPhoneReader(p, refOf(actId, '2043')); });
    await screen.findByTestId('reading-full-screen');
    act(() => { s().triggerMultiSearch(searchesIntoOnePractice(dossier, computeNormaGroups(dossier.items), true)); });
    await waitFor(() => expect(screen.queryByTestId('reading-full-screen')).toBeNull());
    // LC68: the table has no name on screen; the one shown is the active one.
    expect(s().practices.find((x) => x.id === s().activePracticeId)?.label).toBe('Ricorso Rossi');
    await waitFor(() => expect(s().practices.find((x) => x.label === 'Ricorso Rossi')?.acts[0]?.articles).toHaveLength(1));
    expect(s().phoneReader).toBeNull();
  });

  it('the back control returns to the reader\'s subject, or to a row of the table with the reader closed', async () => {
    const p = s().createPractice('P');
    const { actId } = s().addArticlesToPractice(p, CC, [ccArticle('2043'), ccArticle('1218')]);
    panel();
    await screen.findByTestId('practice-phone-view');
    act(() => { s().openPhoneReader(p, refOf(actId, '2043')); });
    await screen.findByTestId('reading-full-screen');
    // a jump out of the reader's article: the reader moves on, the entry names where it was read
    act(() => {
      s().pushReadingBack({ tabId: refOf(actId, '2043').id, blockId: actId, articleId: '2043', label: 'art. 2043 c.c.' });
      s().openPhoneReader(p, refOf(actId, '1218'));
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Torna a art. 2043 c.c.' }));
    await waitFor(() => expect(readers()).toEqual(['art. 2043']));
    expect(s().phoneReader).toEqual({ practiceId: p, ref: refOf(actId, '2043') });

    // a jump out of a row of the table: back to the row, the reader closed
    act(() => {
      s().pushReadingBack({ tabId: p, blockId: actId, articleId: '1218', label: 'art. 1218 c.c.' });
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Torna a art. 1218 c.c.' }));
    expect(s().phoneReader).toBeNull();
    expect(await screen.findByTestId('practice-column')).toBeInTheDocument();
    expect(s().practiceRows[`${p}/${actId}/${practiceArticleKey(ccArticle('1218'))}`]).toBe(true);
  });
});

describe('SearchPanel — an interrupted stream (D-323)', () => {
  const timeBudget = (missing: string[]) => ({
    error: `Caricamento interrotto: tempo esaurito. Ne mancano ${missing.length}: riprova per quelli.`,
    kind: 'time_budget',
    missing,
  });
  const notices = () => notificationStore.getState().entries;

  it('the time-budget line raises one lasting warning with N, M and K, not «Risultato parziale»', async () => {
    s().createPractice('P');
    env.lines = [ccArticle('1'), ccArticle('2'), timeBudget(['3', '4', '5'])];
    panel();
    act(() => { s().triggerSearch(params('1-5')); });
    await waitFor(() => expect(notices()).toHaveLength(1));
    expect(notices()[0]).toMatchObject({
      type: 'warning',
      duration: 0,
      message: 'Caricamento interrotto: caricati 2 di 5 articoli. Mancano 3 articoli.',
      action: { label: 'Carica i mancanti' },
    });
    expect(s().practices[0].acts[0].articles).toHaveLength(2);
    expect(screen.queryByText('Risultato parziale')).toBeNull();
  });

  it('«Carica i mancanti» asks again for the missing articles only, with the same practice, version and annex', async () => {
    const target = s().createPractice('Dossier', { custom: true });
    s().createPractice('Altra');
    env.stream = (request) => (request.article === '1-3'
      ? [ccArticle('1'), timeBudget(['2', '3'])]
      : String(request.article).split(',').map(ccArticle));
    panel();
    const asked = { ...params('1-3'), version_date: '2020-01-01', annex: '2', targetPracticeId: target, tabLabel: 'Dossier' };
    act(() => { s().triggerSearch(asked); });
    await waitFor(() => expect(notices()).toHaveLength(1));
    expect(notices()[0].message).toBe('Caricamento interrotto: caricati 1 di 3 articoli. Mancano 2 articoli.');
    act(() => { notices()[0].action!.onClick(); });
    // the warning closes on the click, so it cannot ask a second time
    expect(notices().filter((n) => n.message.startsWith('Caricamento interrotto') && !n.closing)).toEqual([]);
    await waitFor(() => expect(env.requests).toHaveLength(2));
    // The second request names the missing articles of the same norm, version and annex; the practice and its label
    // stay in the browser (the articles land in `target`, below).
    expect(env.requests[1]).toEqual({ ...params('2,3'), version_date: '2020-01-01', annex: '2' });
    await waitFor(() => expect(s().practices.find((p) => p.id === target)?.acts[0]?.articles).toHaveLength(3));
  });

  it('the notice of a search that ran out of time counts what reached the page, too', async () => {
    s().createPractice('P');
    env.stream = () => [ccArticle('1'), { article_text: 'Art. 2\nTesto 2.', norma_data: { ...CC, data: '1900-01-01', numero_articolo: '2' } }, timeBudget(['3'])];
    render(<MemoryRouter><SearchPanel /></MemoryRouter>);
    act(() => { s().triggerSearch({ ...params('1-3'), filters: { source: 'all' as const, onlyHistorical: false, yearFrom: 1930 } }); });
    await waitFor(() => expect(notices()).toHaveLength(1));
    expect(notices()[0].message).toBe('Caricamento interrotto: caricati 1 di 3 articoli. Manca 1 articolo.');
  });

  it('a stream with fewer articles than the estimate and no closing line raises no warning: the act may not have them', async () => {
    s().createPractice('P');
    env.lines = [ccArticle('1'), ccArticle('2')];
    panel();
    act(() => { s().triggerSearch(params('1-5')); });
    await waitFor(() => expect(s().practices[0].acts[0]?.articles).toHaveLength(2));
    await waitFor(() => expect(env.requests).toHaveLength(1));
    // the search has ended (its progress line is gone) and said nothing
    await waitFor(() => expect(screen.queryByText('Caricamento articoli…')).toBeNull());
    expect(notices().filter((n) => n.message.startsWith('Caricamento interrotto'))).toEqual([]);
  });
});

describe('SearchPanel — «Annulla» stops a long load (12 Dec 2026)', () => {
  const notices = () => notificationStore.getState().entries;
  // The chip lives in the search field in the app; here it is mounted beside the panel, as the field does.
  const panelWithChip = () => render(<MemoryRouter><SearchPanel /><div className="relative"><SearchLoadingChip /></div></MemoryRouter>);
  // As the search field mounts it: the chip hands the focus back to the field's button.
  function FieldWithChip() {
    const buttonRef = useRef<HTMLButtonElement>(null);
    return (
      <div className="relative">
        <button ref={buttonRef} type="button">Apri il menu di ricerca</button>
        <SearchLoadingChip returnFocusTo={buttonRef} />
      </div>
    );
  }
  const OLD_CC = { ...CC, data: '1900-01-01' };

  it('shows the progress in the chip, says it to a screen reader, and covers nothing', async () => {
    s().createPractice('P');
    env.hold = true;
    env.lines = [ccArticle('1'), ccArticle('2')];
    panelWithChip();
    act(() => { s().triggerSearch(params('1-40')); });
    const chip = await screen.findByTestId('search-loading');
    await waitFor(() => expect(chip).toHaveTextContent('2 di 40'));
    // the old floating card is gone: the one status is for the screen reader alone
    const status = screen.getByText('Caricamento articoli…').closest('[role="status"]')!;
    expect(status).toHaveClass('sr-only');
    expect(status).toHaveTextContent('Caricamento articoli… 2 di 40 articoli caricati');
    expect(document.querySelector('.fixed.top-24')).toBeNull();
  });

  it('«Annulla» aborts the request, keeps the articles that came, and says how many', async () => {
    s().createPractice('P');
    env.hold = true;
    env.lines = [ccArticle('1'), ccArticle('2')];
    panelWithChip();
    act(() => { s().triggerSearch(params('1-40')); });
    fireEvent.click(await screen.findByRole('button', { name: 'Annulla il caricamento degli articoli' }));
    await waitFor(() => expect(env.held?.signal?.aborted).toBe(true));
    await waitFor(() => expect(screen.queryByTestId('search-loading')).toBeNull());
    expect(screen.queryByText('Caricamento articoli…')).toBeNull();
    expect(s().practices[0].acts[0].articles).toHaveLength(2);
    expect(notices().map((n) => n.message)).toEqual(['Caricamento interrotto: caricati 2 di 40 articoli.']);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('«Annulla» counts what reached the page, not what the filters dropped on the way', async () => {
    s().createPractice('P');
    env.hold = true;
    env.lines = [ccArticle('1'), { article_text: 'Art. 2\nTesto 2.', norma_data: { ...OLD_CC, numero_articolo: '2' } }, ccArticle('3')];
    panelWithChip();
    act(() => { s().triggerSearch({ ...params('1-40'), filters: { source: 'all' as const, onlyHistorical: false, yearFrom: 1930 } }); });
    fireEvent.click(await screen.findByRole('button', { name: 'Annulla il caricamento degli articoli' }));
    await waitFor(() => expect(screen.queryByTestId('search-loading')).toBeNull());
    expect(s().practices[0].acts[0].articles).toHaveLength(2);
    expect(notices().map((n) => n.message)).toEqual(['Caricamento interrotto: caricati 2 di 40 articoli.']);
  });

  it('«Annulla» gives the focus back to the search field instead of losing it to the page', async () => {
    s().createPractice('P');
    env.hold = true;
    env.lines = [ccArticle('1')];
    render(<MemoryRouter><SearchPanel /><FieldWithChip /></MemoryRouter>);
    act(() => { s().triggerSearch(params('1-40')); });
    const cancel = await screen.findByRole('button', { name: 'Annulla il caricamento degli articoli' });
    cancel.focus();
    fireEvent.click(cancel);
    await waitFor(() => expect(screen.queryByTestId('search-loading')).toBeNull());
    expect(screen.getByRole('button', { name: 'Apri il menu di ricerca' })).toHaveFocus();
  });

  it('the chip going while the focus is elsewhere leaves the focus where it is', async () => {
    s().createPractice('P');
    env.hold = true;
    env.lines = [ccArticle('1')];
    render(<MemoryRouter><SearchPanel /><FieldWithChip /><input aria-label="altrove" /></MemoryRouter>);
    act(() => { s().triggerSearch(params('1-40')); });
    const cancel = await screen.findByRole('button', { name: 'Annulla il caricamento degli articoli' });
    cancel.focus();
    screen.getByLabelText('altrove').focus();
    fireEvent.click(cancel);
    await waitFor(() => expect(screen.queryByTestId('search-loading')).toBeNull());
    expect(screen.getByLabelText('altrove')).toHaveFocus();
  });

  it('«Annulla» also stops the searches queued behind it (the dossier\'s «Apri tutto»)', async () => {
    s().createPractice('P');
    env.hold = true;
    env.lines = [ccArticle('1')];
    panelWithChip();
    act(() => { s().triggerMultiSearch([params('1-40'), params('50-60')]); });
    fireEvent.click(await screen.findByRole('button', { name: 'Annulla il caricamento degli articoli' }));
    await waitFor(() => expect(screen.queryByTestId('search-loading')).toBeNull());
    expect(s().searchQueue).toEqual([]);
    expect(env.requests).toHaveLength(1);
    expect(notices()[0].message).toBe('Caricamento interrotto: caricati 1 di 40 articoli. Le ricerche in coda sono annullate.');
  });

  it('a new search replacing the running one says nothing', async () => {
    s().createPractice('P');
    env.hold = true;
    env.lines = [ccArticle('1')];
    panelWithChip();
    act(() => { s().triggerSearch(params('1-40')); });
    await screen.findByTestId('search-loading');
    const first = env.held;
    act(() => { s().triggerSearch(params('2043')); });
    await waitFor(() => expect(env.requests).toHaveLength(2));
    // The first request is aborted, its read fails and its catch has run before the notice is looked for: a notice that
    // came late would otherwise be missed by an assertion made too soon.
    await waitFor(() => expect(first?.signal?.aborted).toBe(true));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(notices()).toEqual([]);
  });
});

describe('SearchPanel — a refused search says why', () => {
  it("says why in the API's own words: a range whose index cannot be read is not an empty search", async () => {
    s().createPractice('P');
    const why = "Non riesco a leggere ora l'indice di quest'atto, quindi non posso aprire gli artt. 1-5: riprova più tardi, oppure indica gli articoli uno per uno (es. «1, 2, 3»).";
    env.stream = () => ({ status: 503, error: why });
    panel();
    act(() => { s().triggerSearch({ ...dlgsParams('1-5'), annex: '' }); });
    expect(await screen.findByText(why)).toBeInTheDocument();
  });
});

describe('SearchPanel — a search sends the norm and nothing of the desk (G-621, G-678)', () => {
  // What `DeskDrop` queues for a file dropped on the desk: the label is the file's name, often a client's.
  const FILE_NAME = 'atto-di-citazione-cliente';
  const NORM_FIELDS = ['act_number', 'act_type', 'article', 'date', 'version'];

  it('a file dropped on the desk: its name, its practice and the filters stay in the browser', async () => {
    const practiceId = s().createPractice(FILE_NAME, { custom: true, activate: true });
    env.stream = (request) => [ccArticle(String(request.article))];
    panel();
    act(() => {
      s().triggerMultiSearch(['2043', '1218'].map((article) => ({
        ...params(article), tabLabel: FILE_NAME, targetPracticeId: practiceId,
        filters: { source: 'all' as const, onlyHistorical: false },
      })));
    });
    await waitFor(() => expect(env.requests).toHaveLength(2));
    for (const request of env.requests) {
      expect(Object.keys(request).sort()).toEqual(NORM_FIELDS);
      expect(JSON.stringify(request)).not.toContain(FILE_NAME);
      expect(JSON.stringify(request)).not.toContain(practiceId);
    }
    // The label and the practice still do their work here.
    await waitFor(() => expect(s().practices.find((p) => p.id === practiceId)?.acts[0]?.articles).toHaveLength(2));
    expect(s().practices.find((p) => p.id === practiceId)?.label).toBe(FILE_NAME);
  });

  it('a search started from a place on the desk does not name the place', async () => {
    const p = s().createPractice('P');
    env.lines = [ccArticle('2043')];
    panel();
    act(() => { s().triggerSearch({ ...params('2043'), besideId: p }); });
    await waitFor(() => expect(env.requests).toHaveLength(1));
    expect(Object.keys(env.requests[0]).sort()).toEqual(NORM_FIELDS);
  });
});

describe('SearchPanel — a source that refuses us', () => {
  const at = '2026-12-24T11:40:00Z';
  const refused = (numero: string) => ({ ...ccArticle(numero), article_text: undefined, error: 'La fonte…', code: 'source_refused', retry_at: at });

  it('says it once, with the time, the official site and «Riprova» for the articles refused alone', async () => {
    s().createPractice('P');
    const asked: string[] = [];
    env.stream = (request) => { asked.push(String(request.article)); return request.article === '1-3' ? [ccArticle('1'), refused('2'), refused('3')] : [ccArticle('2'), ccArticle('3')]; };
    panel();
    act(() => { s().triggerSearch(params('1-3')); });
    const time = new Date(at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    expect(await screen.findByText(new RegExp(`Riprova dopo le ${time}`))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Apri Normattiva' })).toHaveAttribute('href', 'https://www.normattiva.it/');
    expect(screen.queryByText('Risultato parziale')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    await waitFor(() => expect(asked).toEqual(['1-3', '2,3']));
    await waitFor(() => expect(s().practices[0].acts[0].articles).toHaveLength(3));
  });
});
