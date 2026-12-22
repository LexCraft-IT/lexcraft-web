import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ArticleDiscussionPanel } from '../ArticleDiscussionPanel';
import { articleDiscussionService } from '../../../../services/articleDiscussionService';
import type { ArticleDiscussionThread, ThreadPassage } from '../../../../types';

const authState = vi.hoisted(() => ({ isAdmin: false }));
vi.mock('../../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: authState.isAdmin }) }));

vi.mock('../../../../services/articleDiscussionService', () => ({
  articleDiscussionService: {
    list: vi.fn(),
    create: vi.fn(),
    comment: vi.fn(),
    report: vi.fn(),
    voteThread: vi.fn(),
    voteComment: vi.fn(),
    setPassageReleased: vi.fn(),
  },
}));

// The desktop app's link to LexCraft online (G-659): absent unless a test says otherwise, as on the web online.
const getOnlineState = vi.hoisted(() => vi.fn());
const requestOnlineSignIn = vi.hoisted(() => vi.fn());
const openOnWeb = vi.hoisted(() => vi.fn());
vi.mock('../../../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/localOnline')>()),
  getOnlineState: (...args: unknown[]) => getOnlineState(...args),
  openOnWeb: (...args: unknown[]) => openOnWeb(...args),
  requestOnlineSignIn: (...args: unknown[]) => requestOnlineSignIn(...args),
}));

// Whether the page runs in the desktop app (G-677): the web unless a test says so.
const desktopApp = vi.hoisted(() => ({ inApp: false, answer: false as boolean | undefined }));
vi.mock('../../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => desktopApp.inApp, useDesktopAppAnswer: () => desktopApp.answer }));

// A decision's passage shared with the community (T212): the short composer, the label on the card, the filter.

const KEY = 'cassazione:civile:12345:2024';
const anchor = { normaKey: KEY, articleId: '' };
const passage: ThreadPassage = { quote: 'il termine decorre dalla notifica', start: 40, prefix: 'principio di diritto: ', suffix: '.' };

const thread = (id: string, extra: Partial<ArticleDiscussionThread> = {}): ArticleDiscussionThread => ({
  id, normaKey: KEY, articleId: '', title: '', body: '', passage, articleUrn: null, textHash: 'h',
  target: { kind: 'decision', key: KEY }, passageReleased: false, voteCount: 0, userVoted: false, isOwner: true,
  createdAt: '2026-12-21T10:00:00Z', updatedAt: '2026-12-21T10:00:00Z', user: { id: 'u1', username: 'marta' }, comments: [],
  ...extra,
});

describe('ArticleDiscussionPanel: «Condividi il passaggio»', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getOnlineState.mockResolvedValue(null);
    desktopApp.inApp = false;
    desktopApp.answer = false;
    vi.mocked(articleDiscussionService.list).mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } });
  });

  it('opens the short composer: the three labels, «Passaggio utile» chosen, one optional line, no title', async () => {
    vi.mocked(articleDiscussionService.create).mockResolvedValue(thread('t-new', { passageLabel: 'massima' }));
    const onDraftConsumed = vi.fn();
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" draft={{ passage, share: true }} onDraftConsumed={onDraftConsumed} />);

    expect(screen.getByText('Condividi il passaggio')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Titolo (facoltativo)')).toBeNull();
    expect(screen.queryByText(/riconoscere un cliente/)).toBeNull(); // the app's warning, not the web's
    expect(screen.queryByPlaceholderText(/condividi una domanda/i)).toBeNull();
    const group = screen.getByRole('group', { name: 'Che cos’è questo passaggio' });
    expect(screen.getByRole('button', { name: 'Passaggio utile' })).toHaveAttribute('aria-pressed', 'true');
    expect(group).toContainElement(screen.getByRole('button', { name: 'Massima' }));
    const line = screen.getByRole('textbox', { name: 'Una riga di commento (facoltativa)' });
    expect(line).not.toBeRequired();
    expect(line).toHaveAttribute('maxLength', '280');

    fireEvent.click(screen.getByRole('button', { name: 'Massima' }));
    fireEvent.click(screen.getByRole('button', { name: 'Condividi' }));
    await waitFor(() => expect(articleDiscussionService.create).toHaveBeenCalledWith(anchor, '', '', { passage, articleUrn: undefined, textHash: 'h', label: 'massima' }));
    expect(onDraftConsumed).toHaveBeenCalled();
  });

  it('sends the line when written', async () => {
    vi.mocked(articleDiscussionService.create).mockResolvedValue(thread('t-new', { passageLabel: 'utile', body: 'Utile per i termini.' }));
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" draft={{ passage, share: true }} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Una riga di commento (facoltativa)' }), { target: { value: ' Utile per i termini. ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Condividi' }));
    await waitFor(() => expect(articleDiscussionService.create).toHaveBeenCalledWith(anchor, '', 'Utile per i termini.', expect.objectContaining({ label: 'utile' })));
  });

  it('drops a glossa’s text when the draft becomes a share, and starts a new share from «Passaggio utile»', () => {
    const { rerender } = render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" draft={{ passage }} />);
    fireEvent.change(screen.getByPlaceholderText(/condividi una domanda/i), { target: { value: 'Un testo lungo di una glossa.' } });
    rerender(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" draft={{ passage, share: true }} />);
    expect(screen.getByRole('textbox', { name: 'Una riga di commento (facoltativa)' })).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Massima' }));
    rerender(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" draft={null} />);
    rerender(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" draft={{ passage: { ...passage, start: 41 }, share: true }} />);
    expect(screen.getByRole('button', { name: 'Passaggio utile' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('never sends a line longer than one', async () => {
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" draft={{ passage, share: true }} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Una riga di commento (facoltativa)' }), { target: { value: 'x'.repeat(281) } });
    fireEvent.click(screen.getByRole('button', { name: 'Condividi' }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(articleDiscussionService.create).not.toHaveBeenCalled();
  });

  it('keeps the glossa the text asks for listed under «Passaggi condivisi»', async () => {
    vi.mocked(articleDiscussionService.list).mockResolvedValue({
      data: [thread('t-shared', { passageLabel: 'principio' }), thread('t-glossa', { title: 'Una domanda', body: 'Che ne pensate?' })],
      pagination: { page: 1, limit: 20, total: 2, pages: 1 },
    });
    const { rerender } = render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Passaggi condivisi' }));
    expect(screen.queryByText('Una domanda')).toBeNull();
    rerender(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" focusThreadId="t-glossa" />);
    expect(await screen.findByText('Una domanda')).toBeInTheDocument();
  });

  it('«Discuti» keeps the glossa’s composer, with no label', () => {
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" draft={{ passage }} />);
    expect(screen.getByText('Glossa sul passo')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Che cos’è questo passaggio' })).toBeNull();
  });

  it('shows a shared passage’s label, and filters the panel to the shared passages', async () => {
    vi.mocked(articleDiscussionService.list).mockResolvedValue({
      data: [thread('t-shared', { passageLabel: 'principio', voteCount: 2 }), thread('t-glossa', { title: 'Una domanda', body: 'Che ne pensate?' })],
      pagination: { page: 1, limit: 20, total: 2, pages: 1 },
    });
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" passageStates={{ 't-shared': 'exact', 't-glossa': 'exact' }} />);
    expect(await screen.findByText('Principio di diritto')).toBeInTheDocument();
    expect(screen.getByText('Una domanda')).toBeInTheDocument();
    const filter = screen.getByRole('button', { name: 'Passaggi condivisi' });
    expect(filter).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(filter);
    expect(screen.queryByText('Una domanda')).toBeNull();
    expect(screen.getByText('Principio di diritto')).toBeInTheDocument();
  });

  it('offers no filter while nothing is shared', async () => {
    vi.mocked(articleDiscussionService.list).mockResolvedValue({
      data: [thread('t-glossa', { title: 'Una domanda', body: 'Che ne pensate?' })], pagination: { page: 1, limit: 20, total: 1, pages: 1 },
    });
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} textHash="h" />);
    expect(await screen.findByText('Una domanda')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Passaggi condivisi' })).toBeNull();
  });
});
