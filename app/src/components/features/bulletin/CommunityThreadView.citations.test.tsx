import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { createHash } from 'node:crypto';
import type { CommunityReply, CommunityThread } from '../../../types/community';

// The links in a discussion's words (citex, surface `community`): the answers come from the core by the texts'
// fingerprints; without them the discussion is drawn as it always was.
const { legalFetch } = vi.hoisted(() => ({ legalFetch: vi.fn() }));
vi.mock('../../../services/legalFetch', () => ({ legalFetch }));

const service = vi.hoisted(() => ({
  get: vi.fn(), accept: vi.fn(), comment: vi.fn(), voteThread: vi.fn(), voteComment: vi.fn(), report: vi.fn(),
  reportComment: vi.fn(), editThread: vi.fn(), deleteThread: vi.fn(), editComment: vi.fn(), deleteComment: vi.fn(),
}));
vi.mock('../../../services/articleDiscussionService', () => ({ articleDiscussionService: service }));

import { CommunityThreadView } from './CommunityThreadView';
import { appStore } from '../../../store/useAppStore';
import { ReadingHostContext } from '../practice/readingHost';
import { resetCommunityCitationSpansForTests } from '../../../hooks/useCommunityCitationSpans';

const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const CITED = 'art. 2043 c.c.';
const BODY = `Per me vale ${CITED}, e basta.`;
const REPLY = `Concordo: ${CITED} regge il danno.`;
const COMMENT = `Anche ${CITED}, sì.`;

/** What the core would answer for a text that holds «art. 2043 c.c.»: ready, one resolved norm on those words. */
const readyFor = (text: string) => {
  const start = text.indexOf(CITED);
  return {
    sha256: sha(text), status: 'ready', region: { start: 0, end: text.length },
    spans: start < 0 ? [] : [{
      id: 's1', start, end: start + CITED.length, text: CITED, kind: 'norma', status: 'resolved', reason: null, deduced: null,
      norm: { tipo_atto: 'codice civile', data: null, numero_atto: null, numero_articolo: '2043', allegato: null },
    }],
  };
};
/** The core answers each fingerprint it is asked for from the texts it knows. */
function coreKnows(texts: string[]) {
  legalFetch.mockImplementation(async (url: string, init: { body: string }) => {
    if (url !== '/extract_citations_spans') return { ok: false, json: async () => ({}) };
    const asked = JSON.parse(init.body).items as { sha256: string }[];
    const items = asked.flatMap(({ sha256 }) => texts.filter((t) => sha(t) === sha256).map(readyFor));
    return { ok: true, json: async () => ({ contract: 'citations/1', items }) };
  });
}
const spansRequests = () => legalFetch.mock.calls.filter(([url]) => url === '/extract_citations_spans');

function reply(over: Partial<CommunityReply> = {}): CommunityReply {
  return {
    id: 'r1', parentId: null, body: REPLY, user: { id: 'u2', username: 'luigi' }, createdAt: '2026-11-10T11:00:00Z', editedAt: null,
    deleted: false, removed: false, hidden: null, voteCount: 1, userVoted: false, isOwner: false, accepted: false, comments: [], ...over,
  };
}
function thread(over: Partial<CommunityThread> = {}): CommunityThread {
  return {
    id: 't1', normaKey: 'codice-civile--2043', articleId: '2043', articleLabel: null, version: null, target: { kind: 'article' }, decisionLabel: null,
    title: 'Danno ingiusto', body: BODY, passage: null, passageWithheld: false, passageReleased: false, articleUrn: null, textHash: null,
    user: { id: 'u1', username: 'marta' }, materia: null, createdAt: '2026-11-10T10:00:00Z', lastActivityAt: '2026-11-11T10:00:00Z', editedAt: null,
    deleted: false, locked: false, hidden: null, acceptedCommentId: null, voteCount: 0, userVoted: false, replyCount: 1, isOwner: false,
    replies: [reply({ comments: [reply({ id: 'c1', parentId: 'r1', body: COMMENT })] })], ...over,
  } as CommunityThread;
}

const Where = () => <span data-testid="where">{useLocation().pathname}</span>;
const renderThread = () => render(
  <MemoryRouter initialEntries={['/forum/community/t1']}>
    <Routes><Route path="/forum/community/:threadId" element={<CommunityThreadView threadId="t1" onChanged={vi.fn()} />} /></Routes>
    <Where />
  </MemoryRouter>,
);
const words = (text: string) => screen.findByText((_, el) => el?.tagName === 'P' && el.textContent === text);

const original = appStore.getState();
beforeEach(() => { resetCommunityCitationSpansForTests(); legalFetch.mockReset(); Object.values(service).forEach((fn) => fn.mockReset()); });
afterEach(() => { appStore.setState({ triggerSearch: original.triggerSearch }); vi.restoreAllMocks(); });

describe('CommunityThreadView: the links in the words (citex, surface community)', () => {
  it('asks the texts of the discussion, its reply and its comment in one request, and links the norm in each', async () => {
    service.get.mockResolvedValue(thread());
    coreKnows([BODY, REPLY, COMMENT]);
    const { container } = renderThread();
    await waitFor(() => expect(container.querySelectorAll('.citation-hover')).toHaveLength(3));
    expect(spansRequests()).toHaveLength(1);
    const body = JSON.parse(spansRequests()[0][1].body);
    expect(body.items).toEqual([BODY, REPLY, COMMENT].map((text) => ({ sha256: sha(text), context: { surface: 'community' } })));
    // The words are the words: not a character moved, in the discussion, the reply and the comment.
    for (const text of [BODY, REPLY, COMMENT]) {
      const paragraph = await words(text);
      expect(within(paragraph).getByText(CITED)).toHaveClass('citation-hover');
      expect(paragraph).toHaveClass('whitespace-pre-wrap');
    }
  });

  it('draws the discussion as it always was while nothing is known: a refusal, or a text the core never read', async () => {
    service.get.mockResolvedValue(thread());
    legalFetch.mockResolvedValue({ ok: false, json: async () => ({}) });
    const { container } = renderThread();
    const paragraph = await words(BODY);
    await waitFor(() => expect(legalFetch).toHaveBeenCalled());
    expect(paragraph.outerHTML).toBe(`<p class="mt-4 max-w-measure whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">${BODY}</p>`);
    expect(container.querySelectorAll('.citation-hover, .citation-open')).toHaveLength(0);
  });

  it('leaves a request that fails with the rest of the page standing', async () => {
    service.get.mockResolvedValue(thread());
    legalFetch.mockRejectedValue(new TypeError('rete'));
    const { container } = renderThread();
    await words(REPLY);
    await waitFor(() => expect(legalFetch).toHaveBeenCalled());
    expect(container.querySelectorAll('.citation-hover')).toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'Danno ingiusto' })).toBeInTheDocument();
  });

  it('asks nothing for a text that is gone: a deleted discussion, a removed reply', async () => {
    service.get.mockResolvedValue(thread({ replies: [reply({ removed: true }), reply({ id: 'r2', deleted: true })] }));
    coreKnows([BODY]);
    const { container } = renderThread();
    await words(BODY);
    await waitFor(() => expect(container.querySelectorAll('.citation-hover')).toHaveLength(1));
    expect(JSON.parse(spansRequests()[0][1].body).items).toEqual([{ sha256: sha(BODY), context: { surface: 'community' } }]);
    expect(screen.getByText('Rimossa dalla moderazione.')).toBeInTheDocument();
  });

  it('asks nothing for what moderation hid: a hidden reply or comment, and the whole of a hidden discussion', async () => {
    const hiddenReply = reply({ id: 'r9', body: `Nascosta: ${CITED}`, hidden: { category: 'spam' }, comments: [] });
    const shown = reply({ comments: [reply({ id: 'c9', parentId: 'r1', body: `Commento nascosto: ${CITED}`, hidden: { category: 'spam' } })] });
    service.get.mockResolvedValue(thread({ replies: [hiddenReply, shown] }));
    coreKnows([BODY, REPLY]);
    const { container, unmount } = renderThread();
    await words(REPLY);
    await waitFor(() => expect(container.querySelectorAll('.citation-hover')).toHaveLength(2));
    expect(JSON.parse(spansRequests()[0][1].body).items).toEqual([BODY, REPLY].map((text) => ({ sha256: sha(text), context: { surface: 'community' } })));
    unmount();
    legalFetch.mockClear();
    service.get.mockResolvedValue(thread({ hidden: { category: 'spam' } }));
    renderThread();
    await words(REPLY);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(legalFetch).not.toHaveBeenCalled();
  });

  it('a deleted discussion asks nothing at all', async () => {
    service.get.mockResolvedValue(thread({ deleted: true, replies: [] }));
    renderThread();
    await screen.findByRole('heading', { name: 'Discussione cancellata dall’autore' });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    expect(legalFetch).not.toHaveBeenCalled();
  });

  it('a click on a link shows the norm’s preview, and «Apri accanto» opens it in the reader, from the Forum by the search page', async () => {
    service.get.mockResolvedValue(thread({ replies: [] }));
    coreKnows([BODY]);
    const triggerSearch = vi.fn();
    appStore.setState({ triggerSearch });
    legalFetch.mockImplementation(async (url: string, init: { body: string }) => {
      if (url === '/fetch_article_text') return { ok: true, json: async () => [{ article_text: 'Qualunque fatto doloso o colposo…', url: 'https://example.test' }] };
      const asked = JSON.parse(init.body).items as { sha256: string }[];
      return { ok: true, json: async () => ({ contract: 'citations/1', items: asked.map(() => readyFor(BODY)) }) };
    });
    const { container } = renderThread();
    await waitFor(() => expect(container.querySelectorAll('.citation-hover')).toHaveLength(1));
    // Nothing on hover.
    fireEvent.mouseEnter(container.querySelector('.citation-hover')!);
    expect(legalFetch.mock.calls.some(([url]) => url === '/fetch_article_text')).toBe(false);
    fireEvent.click(container.querySelector('.citation-hover')!);
    const preview = await screen.findByRole('dialog', { name: /Anteprima di/ });
    await waitFor(() => expect(legalFetch).toHaveBeenCalledWith('/fetch_article_text', expect.objectContaining({ method: 'POST' })));
    expect(JSON.parse(legalFetch.mock.calls.find(([url]) => url === '/fetch_article_text')![1].body)).toMatchObject({ act_type: 'codice civile', article: '2043' });
    fireEvent.click(within(preview).getByRole('button', { name: 'Apri accanto' }));
    // The Forum's page is left for the search page, where the search lands.
    expect(screen.getByTestId('where').textContent).toBe('/');
    expect(triggerSearch).toHaveBeenCalledWith(expect.objectContaining({ act_type: 'codice civile', article: '2043', version: 'vigente' }));
  });

  it('inside a reading with a host (a dossier), «Apri accanto» goes to the host’s search and leaves no page', async () => {
    service.get.mockResolvedValue(thread({ replies: [] }));
    const hostSearch = vi.fn();
    const triggerSearch = vi.fn();
    appStore.setState({ triggerSearch });
    legalFetch.mockImplementation(async (url: string, init: { body: string }) => {
      if (url === '/fetch_article_text') return { ok: true, json: async () => [{ article_text: 'Qualunque fatto doloso o colposo…', url: 'https://example.test' }] };
      const asked = JSON.parse(init.body).items as { sha256: string }[];
      return { ok: true, json: async () => ({ contract: 'citations/1', items: asked.map(() => readyFor(BODY)) }) };
    });
    const { container } = render(
      <ReadingHostContext.Provider value={{ search: hostSearch }}>
        <MemoryRouter initialEntries={['/forum/community/t1']}>
          <Routes><Route path="/forum/community/:threadId" element={<CommunityThreadView threadId="t1" onChanged={vi.fn()} />} /></Routes>
          <Where />
        </MemoryRouter>
      </ReadingHostContext.Provider>,
    );
    await waitFor(() => expect(container.querySelectorAll('.citation-hover')).toHaveLength(1));
    fireEvent.click(container.querySelector('.citation-hover')!);
    const preview = await screen.findByRole('dialog', { name: /Anteprima di/ });
    fireEvent.click(within(preview).getByRole('button', { name: 'Apri accanto' }));
    expect(hostSearch).toHaveBeenCalledWith(expect.objectContaining({ act_type: 'codice civile', article: '2043', version: 'vigente' }));
    expect(triggerSearch).not.toHaveBeenCalled();
    expect(screen.getByTestId('where').textContent).toBe('/forum/community/t1');
  });
});
