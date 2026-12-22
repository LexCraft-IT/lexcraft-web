import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createHash } from 'node:crypto';
import type { ArticleDiscussionThread } from '../../../../types';

// The links in the glosses' words (citex, surface `community`): asked for the glosses that are open, and the gloss is
// drawn as it always was while nothing is known.
const { legalFetch } = vi.hoisted(() => ({ legalFetch: vi.fn() }));
vi.mock('../../../../services/legalFetch', () => ({ legalFetch }));
vi.mock('../../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: false }) }));
vi.mock('../../../../services/articleDiscussionService', () => ({
  articleDiscussionService: { list: vi.fn(), create: vi.fn(), comment: vi.fn(), report: vi.fn(), voteThread: vi.fn(), voteComment: vi.fn(), setPassageReleased: vi.fn() },
}));

import { ArticleDiscussionPanel } from '../ArticleDiscussionPanel';
import { articleDiscussionService } from '../../../../services/articleDiscussionService';
import { resetCommunityCitationSpansForTests } from '../../../../hooks/useCommunityCitationSpans';

const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const CITED = 'art. 1453 c.c.';
const BODY = `Si applica ${CITED} anche qui.`;
const COMMENT = `Sì, ${CITED}.`;
const OTHER = `Un’altra glossa su ${CITED}.`;

const readyFor = (text: string) => {
  const start = text.indexOf(CITED);
  return {
    sha256: sha(text), status: 'ready', region: { start: 0, end: text.length },
    spans: [{
      id: 's1', start, end: start + CITED.length, text: CITED, kind: 'norma', status: 'resolved', reason: null, deduced: null,
      norm: { tipo_atto: 'codice civile', data: null, numero_atto: null, numero_articolo: '1453', allegato: null },
    }],
  };
};
function coreKnows(texts: string[]) {
  legalFetch.mockImplementation(async (_url: string, init: { body: string }) => {
    const asked = JSON.parse(init.body).items as { sha256: string }[];
    return { ok: true, json: async () => ({ contract: 'citations/1', items: asked.flatMap(({ sha256 }) => texts.filter((t) => sha(t) === sha256).map(readyFor)) }) };
  });
}

const thread = (over: Partial<ArticleDiscussionThread> = {}): ArticleDiscussionThread => ({
  id: 'g1', normaKey: 'k1', articleId: '1453', version: null, title: 'Risoluzione', body: BODY, passage: null, articleUrn: null, textHash: null,
  target: { kind: 'article' }, passageReleased: false, voteCount: 0, userVoted: false, isOwner: false, createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z', user: { id: 'u1', username: 'marta' },
  comments: [{ id: 'c1', parentId: null, body: COMMENT, user: { id: 'u2', username: 'luca' }, createdAt: '2026-12-01T11:00:00Z', voteCount: 0, userVoted: false, isOwner: false, deleted: false }],
  ...over,
} as ArticleDiscussionThread);

const anchor = { normaKey: 'k1', articleId: '1453', articleLabel: '1453' };
const renderPanel = () => render(<MemoryRouter><ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} /></MemoryRouter>);
const list = (threads: ArticleDiscussionThread[]) => vi.mocked(articleDiscussionService.list).mockResolvedValue({ data: threads, pagination: { page: 1, limit: 20, total: threads.length, pages: 1 } });
const spansRequests = () => legalFetch.mock.calls.filter(([url]) => url === '/extract_citations_spans');

beforeEach(() => { resetCommunityCitationSpansForTests(); legalFetch.mockReset(); vi.mocked(articleDiscussionService.list).mockReset(); });
afterEach(() => vi.restoreAllMocks());

describe('ArticleDiscussionPanel: the links in the words (citex, surface community)', () => {
  it('asks nothing while no gloss is open', async () => {
    list([thread(), thread({ id: 'g2', title: 'Altra', body: OTHER, comments: [] })]);
    coreKnows([BODY, COMMENT, OTHER]);
    renderPanel();
    await screen.findByText('Risoluzione');
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(legalFetch).not.toHaveBeenCalled();
  });

  it('opening a gloss asks its text and its comments in one request, and links the norm in each', async () => {
    list([thread(), thread({ id: 'g2', title: 'Altra', body: OTHER, comments: [] })]);
    coreKnows([BODY, COMMENT, OTHER]);
    const { container } = renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: /Risoluzione/ }));
    await waitFor(() => expect(container.ownerDocument.querySelectorAll('.citation-hover')).toHaveLength(2));
    expect(spansRequests()).toHaveLength(1);
    expect(JSON.parse(spansRequests()[0][1].body).items).toEqual([BODY, COMMENT].map((text) => ({ sha256: sha(text), context: { surface: 'community' } })));
    for (const text of [BODY, COMMENT]) {
      const paragraph = screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === text);
      expect(within(paragraph).getByText(CITED)).toHaveClass('citation-hover');
    }
    // The gloss that stayed closed was never asked for.
    expect(screen.queryByText(OTHER)).toBeNull();
  });

  it('draws a gloss as it always was when the core has nothing: same paragraph, no link', async () => {
    list([thread()]);
    legalFetch.mockResolvedValue({ ok: false, json: async () => ({}) });
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: /Risoluzione/ }));
    const paragraph = await screen.findByText(BODY);
    await waitFor(() => expect(legalFetch).toHaveBeenCalled());
    expect(paragraph.outerHTML).toBe(`<p class="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">${BODY}</p>`);
    expect(document.querySelectorAll('.citation-hover, .citation-open')).toHaveLength(0);
  });

  it('a click on a link shows the norm’s preview, in the panel’s own container', async () => {
    list([thread({ comments: [] })]);
    coreKnows([BODY]);
    renderPanel();
    fireEvent.click(await screen.findByRole('button', { name: /Risoluzione/ }));
    await waitFor(() => expect(document.querySelectorAll('.citation-hover')).toHaveLength(1));
    legalFetch.mockImplementation(async () => ({ ok: true, json: async () => [{ article_text: 'La risoluzione del contratto…', url: 'https://example.test' }] }));
    fireEvent.click(document.querySelector('.citation-hover')!);
    const preview = await screen.findByRole('dialog', { name: /Anteprima di/ });
    expect(within(preview).getByRole('button', { name: 'Apri accanto' })).toBeInTheDocument();
    expect(legalFetch).toHaveBeenCalledWith('/fetch_article_text', expect.objectContaining({ method: 'POST' }));
  });
});
