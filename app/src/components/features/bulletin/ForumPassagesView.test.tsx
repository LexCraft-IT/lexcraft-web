import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { CommunityFeedItem } from '../../../types/community';

// The Forum's count belongs to «Dossier pubblici»: only that page clears it and starts the Forum's tour.
const forum = vi.hoisted(() => ({ markRead: vi.fn(), tryStartTour: vi.fn(), getCommunityNotifications: vi.fn(), markCommunityRead: vi.fn() }));
vi.mock('../../../services/notificationService', () => ({ notificationService: forum }));
vi.mock('../../../hooks/useTour', () => ({ useTour: () => ({ tryStartTour: forum.tryStartTour }) }));

const service = vi.hoisted(() => ({
  feed: vi.fn(),
  get: vi.fn(),
  accept: vi.fn(),
  comment: vi.fn(),
  voteThread: vi.fn(),
  voteComment: vi.fn(),
  report: vi.fn(),
  reportComment: vi.fn(),
  editThread: vi.fn(),
  deleteThread: vi.fn(),
  editComment: vi.fn(),
  deleteComment: vi.fn(),
}));
vi.mock('../../../services/articleDiscussionService', () => ({ articleDiscussionService: service }));

// Whether the page runs in the desktop app (G-677): the web unless a test says so.
const desktop = vi.hoisted(() => ({ inApp: false }));
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => desktop.inApp, useDesktopAppAnswer: () => desktop.inApp }));

const moderation = vi.hoisted(() => ({ appeal: vi.fn() }));
vi.mock('../../../services/forumModerationService', () => ({ forumModerationService: moderation }));

const profiles = vi.hoisted(() => ({ own: vi.fn() }));
vi.mock('../../../services/forumProfileService', () => ({ forumProfileService: profiles }));

import { ForumCommunityPage } from './ForumCommunityPage';
import { passagePath } from './feedLabels';

// The Forum's «Passaggi delle sentenze» (T212): the decisions' passages the community shared, a view on the glosse.

const KEY = 'cassazione:civile:12345:2024';
const ID = '3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b';

function passageItem(over: Partial<CommunityFeedItem> = {}): CommunityFeedItem {
  return {
    id: ID, title: '', excerpt: 'Utile per i termini.', normaKey: KEY, articleId: '', articleLabel: null, version: null, articleUrn: null,
    target: { kind: 'decision', key: KEY }, decisionLabel: 'Cass. civ., n. 12345/2024',
    passage: { quote: 'il termine decorre dalla notifica', start: 40, withheld: false }, passageLabel: 'principio',
    user: { id: 'u1', username: 'marta' }, materia: null, voteCount: 3, userVoted: false, replyCount: 1, acceptedCommentId: null,
    createdAt: '2026-12-21T10:00:00Z', lastActivityAt: '2026-12-21T10:00:00Z', editedAt: null, deleted: false, locked: false, isOwner: false,
    ...over,
  };
}

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname}{location.search}</p>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/forum/community" element={<ForumCommunityPage />} />
        <Route path="/forum/community/passaggi" element={<ForumCommunityPage view="passages" />} />
        <Route path="/forum/community/:threadId" element={<ForumCommunityPage />} />
        <Route path="/sentenze/*" element={<p>sentenza</p>} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );
}

const page = (data: CommunityFeedItem[], pages = 1) => ({ data, pagination: { page: 1, limit: 20, total: data.length, pages } });

beforeEach(() => {
  vi.clearAllMocks();
  forum.getCommunityNotifications.mockResolvedValue({ data: [], unread: 0, pagination: { page: 1, limit: 20, total: 0, pages: 0 } });
  desktop.inApp = false;
  profiles.own.mockResolvedValue({ profile: null, required: false, canWrite: true, canSign: true, score: 0, contributions: { glosse: 0, risposte: 0 }, roles: [], nameWithdrawn: null });
});

describe('passagePath', () => {
  it('opens the decision at its address with the glossa', () => {
    expect(passagePath(passageItem())).toBe(`/sentenze/cassazione-civile/12345/2024?glossa=${ID}`);
    expect(passagePath(passageItem({ target: { kind: 'article' } }))).toBeNull();
    expect(passagePath(passageItem({ target: { kind: 'decision', key: 'non-una-chiave' } }))).toBeNull();
    // A withheld passage would not land for this reader: its discussion opens instead.
    expect(passagePath(passageItem({ passage: { quote: null, start: 40, withheld: true } }))).toBe(`/forum/community/${ID}`);
  });
});

describe('ForumCommunityPage: «Passaggi delle sentenze»', () => {
  it('lists the shared passages, the most voted first, each opening its decision on the passage', async () => {
    service.feed.mockResolvedValue(page([passageItem()]));
    renderAt('/forum/community/passaggi');
    expect(await screen.findByText('«il termine decorre dalla notifica»')).toBeInTheDocument();
    expect(service.feed).toHaveBeenCalledTimes(1);
    expect(service.feed).toHaveBeenCalledWith({ page: 1, passages: true, sort: 'popular' });
    const row = within(screen.getByRole('list'));
    expect(row.getByText('Principio di diritto')).toBeInTheDocument();
    expect(row.getByText('Utile per i termini.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Passaggi delle sentenze' })).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('link', { name: /^Apri Principio di diritto: Cass\. civ\., n\. 12345\/2024/ }));
    expect(screen.getByTestId('where')).toHaveTextContent(`/sentenze/cassazione-civile/12345/2024?glossa=${ID}`);
  });

  it('asks the server again for a label, a court and the latest first', async () => {
    service.feed.mockResolvedValue(page([passageItem()]));
    renderAt('/forum/community/passaggi');
    await screen.findByText('«il termine decorre dalla notifica»');
    fireEvent.click(screen.getByRole('button', { name: 'Massima' }));
    await waitFor(() => expect(service.feed).toHaveBeenLastCalledWith({ page: 1, passages: true, sort: 'popular', label: 'massima' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Corte' }), { target: { value: 'corte_costituzionale' } });
    await waitFor(() => expect(service.feed).toHaveBeenLastCalledWith({ page: 1, passages: true, sort: 'popular', label: 'massima', court: 'corte_costituzionale' }));
    fireEvent.click(screen.getByRole('button', { name: 'Più recenti' }));
    await waitFor(() => expect(service.feed).toHaveBeenLastCalledWith({ page: 1, passages: true, sort: 'recent', label: 'massima', court: 'corte_costituzionale' }));
  });

  it('keeps the answer to the last filter chosen, not a slower earlier one', async () => {
    let answerFirst: (value: unknown) => void = () => undefined;
    service.feed
      .mockResolvedValueOnce(page([passageItem()]))
      .mockImplementationOnce(() => new Promise((resolve) => { answerFirst = resolve; }))
      .mockResolvedValueOnce(page([passageItem({ id: 'p2', passageLabel: 'principio', passage: { quote: 'la regola giusta', start: 0, withheld: false } })]));
    renderAt('/forum/community/passaggi');
    await screen.findByText('«il termine decorre dalla notifica»');
    fireEvent.click(screen.getByRole('button', { name: 'Massima' }));
    fireEvent.click(screen.getByRole('button', { name: 'Principio di diritto' }));
    expect(await screen.findByText('«la regola giusta»')).toBeInTheDocument();
    answerFirst(page([passageItem({ id: 'p1', passageLabel: 'massima', passage: { quote: 'una massima vecchia', start: 0, withheld: false } })]));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByText('«una massima vecchia»')).toBeNull();
    expect(screen.getByText('«la regola giusta»')).toBeInTheDocument();
  });

  it('says «in verifica» where the server withholds the words', async () => {
    service.feed.mockResolvedValue(page([passageItem({ passage: { quote: null, start: 40, withheld: true } })]));
    renderAt('/forum/community/passaggi');
    expect(await screen.findByText(/Passaggio in verifica/)).toBeInTheDocument();
    expect(screen.queryByText(/il termine decorre/)).toBeNull();
  });

  it('says how passages are shared when there is none', async () => {
    service.feed.mockResolvedValue(page([]));
    renderAt('/forum/community/passaggi');
    expect(await screen.findByText('Nessun passaggio condiviso ancora.')).toBeInTheDocument();
  });

  it('keeps the discussions at their address, with the views’ links', async () => {
    service.feed.mockResolvedValue(page([]));
    renderAt('/forum/community');
    await screen.findByText('Nessuna discussione ancora.');
    expect(service.feed).toHaveBeenCalledWith({ page: 1 });
    expect(screen.getByRole('link', { name: 'Discussioni' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Passaggi delle sentenze' })).toHaveAttribute('href', '/forum/community/passaggi');
  });
});
