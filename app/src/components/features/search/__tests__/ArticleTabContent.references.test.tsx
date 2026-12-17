import { fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { ArticleData, NormaVisitata } from '../../../../types';

// «Rinvii ad altri atti» of the margin, read on a phone's layout (the voices under the text, in the page): each entry
// goes to a link of the text, with the parser alone and with citex over the whole text (T204).
const desktop = vi.hoisted(() => ({ value: true }));
vi.mock('../../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => desktop.value, isDesktopViewport: () => desktop.value, useMediaQuery: () => desktop.value }));
vi.mock('../../../../spike/variante', async (importOriginal) => ({ ...(await importOriginal<object>()), useVariante: () => 'b' }));
vi.mock('../../../../services/articleDiscussionService', () => ({
  articleDiscussionService: {
    list: vi.fn().mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, pages: 1 } }),
    listPassages: vi.fn().mockResolvedValue([]),
    create: vi.fn(), comment: vi.fn(), report: vi.fn(), voteThread: vi.fn(), voteComment: vi.fn(), setPassageReleased: vi.fn(),
  },
}));
vi.mock('../../../../services/studiaService', () => ({ studiaService: { forArticle: () => Promise.resolve([]) } }));
vi.mock('../../../../services/authService', () => ({ isSessionKnown: () => true, isAuthenticated: () => true }));
vi.mock('../../../../services/notificationService', () => ({ notificationService: { checkNorma: vi.fn().mockResolvedValue({ changed: false }) } }));
vi.mock('../../../../features/merlt/useMerltFeatures', () => ({
  useMerltFeatures: () => ({ canContribute: false, qaAskable: false, consentLevel: 'none', merltEnabled: false }),
}));
vi.mock('../../../../plugins/PluginSlot', () => ({ PluginSlot: () => null }));
vi.mock('../../dossier/AddToDossierPopover', () => ({ AddToDossierPopover: () => null }));
vi.mock('../CaseLawSection', () => ({
  CaseLawSection: ({ open }: { open?: boolean }) => <div data-testid="caselaw" data-open={String(open)} />,
}));

import { ArticleTabContent } from '../ArticleTabContent';
import { appStore } from '../../../../store/useAppStore';

const NORMA: NormaVisitata = {
  tipo_atto: 'codice civile', data: '1942-03-16', numero_atto: '262', numero_articolo: '1284', allegato: '2',
  urn: 'urn:nir:stato:regio.decreto:1942-03-16;262:2~art1284',
};
const BASE = { norma_data: NORMA, url: 'https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:regio.decreto:1942-03-16;262:2~art1284' } as ArticleData;

beforeEach(() => {
  desktop.value = false;
  window.history.replaceState(null, '', '/');
  window.sessionStorage.clear();
  appStore.setState({
    highlights: [], annotations: [], bookmarks: [], dossiers: [],
    loadAnnotationsForArticle: vi.fn(), loadHighlightsForArticle: vi.fn(),
  });
});
afterEach(() => vi.restoreAllMocks());

describe('ArticleTabContent, «Rinvii ad altri atti» finds its links in the text (T204)', () => {
  const show = (data: ArticleData) => render(<MemoryRouter><ArticleTabContent data={data} tabId="t1" /></MemoryRouter>);
  const TEXT = "Art. 1284.\n\nGli interessi, come all'art. 185 c.p., all'art. 640 c.p. e all'art. 7 del d.lgs. 196/2003.\n\nAGGIORNAMENTO (1)\n\n La L. 29 maggio 1982, n. 304, ha disposto.";
  const at = (text: string) => ({ start: TEXT.indexOf(text), end: TEXT.indexOf(text) + text.length, text });
  const cp = { tipo_atto: 'codice penale', data: '1930-10-19', numero_atto: '1398', allegato: null };

  /** Every entry of the panel goes to a link of the text: the one its key names, which the reader scrolls to and lights. */
  const everyEntryFindsItsLink = (container: HTMLElement) => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    const buttons = [...container.querySelectorAll<HTMLElement>('[data-margin-voice="references"] li button')];
    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) {
      scrolled.mockClear();
      fireEvent.click(button);
      expect(scrolled).toHaveBeenCalledTimes(1);
      const link = scrolled.mock.contexts[0] as HTMLElement;
      expect(link).toHaveClass('citation-hover');
      expect(link).toHaveClass('vlx-flash');
    }
    return buttons.map((b) => b.textContent);
  };

  it('with the parser alone: every entry has its link', () => {
    const { container } = show({ ...BASE, article_text: TEXT });
    expect(everyEntryFindsItsLink(container)).toHaveLength(3);
  });

  it('with citex over the whole text: the entries are the links drawn, none for what citex held back', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => (String(input) === '/extract_citations_spans'
      ? Promise.resolve(new Response(JSON.stringify({ contract: 'citations/1', items: [{
        sha256: 'd'.repeat(64), status: 'ready', region: { start: 0, end: TEXT.length },
        spans: [
          { id: 's1', ...at('art. 185 c.p.'), kind: 'norma', status: 'resolved', reason: null, norm: { ...cp, numero_articolo: '185' }, deduced: null },
          { id: 's2', ...at('art. 640 c.p.'), kind: 'norma', status: 'unresolved', reason: 'not_certain', norm: null, deduced: null },
        ],
      }] })))
      : Promise.resolve(new Response('[]'))) as Promise<Response>);
    const { container } = show({ ...BASE, article_text: TEXT, article_text_sha256: 'd'.repeat(64), article_text_surface: 'article' });
    await waitFor(() => expect(container.querySelector('.citation-open')).not.toBeNull());
    const labels = everyEntryFindsItsLink(container);
    // The code penal's 185 (citex's, with its full date) and the decree's article 7 (the parser's, citex silent); not 640.
    expect(labels).toHaveLength(2);
    expect(labels.join(' ')).not.toMatch(/640/);
    fetchMock.mockRestore();
  });
});


