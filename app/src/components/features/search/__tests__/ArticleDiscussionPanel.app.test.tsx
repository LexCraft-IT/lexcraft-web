import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ArticleDiscussionPanel } from '../ArticleDiscussionPanel';
import { articleDiscussionService } from '../../../../services/articleDiscussionService';
import type { ArticleDiscussionThread, ThreadPassage } from '../../../../types';

/** The reader's panel in a desktop app that offers publishing (G-850, core spec 2026-12-22-app-community-writes §3-4). */
vi.mock('../../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: true }) }));
vi.mock('../../../../services/articleDiscussionService', () => ({
  articleDiscussionService: { list: vi.fn(), get: vi.fn(), create: vi.fn(), comment: vi.fn(), report: vi.fn(), voteThread: vi.fn(), voteComment: vi.fn(), setPassageReleased: vi.fn() },
}));
const openOnWeb = vi.hoisted(() => vi.fn());
vi.mock('../../../../services/localOnline', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/localOnline')>()),
  getOnlineState: () => Promise.resolve({ available: true, signedIn: true, glosse: true, publishOffered: true, publish: true }),
  openOnWeb,
}));
vi.mock('../../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => true, useDesktopAppAnswer: () => true }));
const ensurePublishing = vi.hoisted(() => vi.fn());
vi.mock('../../../../services/communityPublish', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../services/communityPublish')>()), ensurePublishing,
}));

const service = vi.mocked(articleDiscussionService);
const anchor = { normaKey: 'codice-civile', articleId: '1453' };
const passage: ThreadPassage = { quote: 'parola '.repeat(200).trim(), start: 4, prefix: 'prima ', suffix: ' dopo' };
const thread = (id: string, extra: Partial<ArticleDiscussionThread> = {}): ArticleDiscussionThread => ({
  id, normaKey: 'codice-civile', articleId: '1453', title: `Glossa ${id}`, body: `Testo ${id}`, passage: null, articleUrn: null, textHash: null,
  target: { kind: 'article' }, passageReleased: false, voteCount: 0, userVoted: false, isOwner: false,
  createdAt: '2026-12-22T10:00:00Z', updatedAt: '2026-12-22T10:00:00Z', user: { id: 'u1', username: 'marta' }, comments: [], ...extra,
});
const page = (threads: ArticleDiscussionThread[]) => ({ data: threads, pagination: { page: 1, limit: 20, total: threads.length, pages: 1 } });
const four = ['a', 'b', 'c', 'd'].map((id) => thread(id));
const CLIENT_WARNING = 'Non scrivere nomi o fatti che facciano riconoscere un cliente.';
const unknown = { status: 502, message: 'x', data: { code: 'outcome_unknown' } };

async function write(props: Partial<Parameters<typeof ArticleDiscussionPanel>[0]> = {}) {
  render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} layout="margin" {...props} />);
  if (!props.draft) fireEvent.click(await screen.findByRole('button', { name: /Scrivi una glossa/ }));
  const body = await screen.findByRole('textbox', { name: 'Testo della glossa' });
  if (!props.draft) fireEvent.change(screen.getByRole('textbox', { name: 'Titolo della glossa' }), { target: { value: 'Titolo mio' } });
  fireEvent.change(body, { target: { value: 'Parole mie' } });
  await screen.findByText('Avv. Prova');
}

beforeEach(() => {
  vi.clearAllMocks();
  ensurePublishing.mockResolvedValue({ name: 'Avv. Prova', glossa: null, reply: null });
  openOnWeb.mockResolvedValue(undefined);
  service.list.mockResolvedValue(page(four));
});

describe('ArticleDiscussionPanel in the app that publishes', () => {
  it('says the online account\'s name, shows the passage whole, and what goes with it', async () => {
    await write({ draft: { passage } });
    const quote = screen.getByText(`«${passage.quote}»`);
    expect(quote.className).not.toContain('line-clamp');
    expect(quote.className).toContain('overflow-y-auto');
    expect(screen.getByText(/Con il passaggio partono gli estremi del testo e qualche parola prima e dopo, per ritrovarlo\./)).toBeInTheDocument();
  });

  it.each<[string, Partial<Parameters<typeof ArticleDiscussionPanel>[0]>]>([
    ['a glossa', {}],
    ['a glossa on a passage', { draft: { passage } }],
    ['a shared passage', { draft: { passage, share: true } }],
  ])('warns about the clients while %s is written, the name known or not', async (_, props) => {
    ensurePublishing.mockResolvedValue({ name: null, glossa: null, reply: null });
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} layout="margin" {...props} />);
    if (!props.draft) fireEvent.click(await screen.findByRole('button', { name: /Scrivi una glossa/ }));
    expect(await screen.findByText(CLIENT_WARNING)).toBeVisible();
  });

  it('warns about the clients while a reply is written', async () => {
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} layout="margin" />);
    fireEvent.click(await screen.findByRole('button', { name: /Glossa a/ }));
    expect(screen.queryByText(CLIENT_WARNING)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Rispondi' }));
    expect(await screen.findByText(CLIENT_WARNING)).toBeVisible();
  });

  it('publishes, keeps the new glossa in sight past the three, and leads to the site to change it', async () => {
    service.create.mockResolvedValue(thread('mia', { isOwner: true }));
    await write();
    fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Apri sul sito' }));
    expect(openOnWeb).toHaveBeenCalledWith('/forum/community/mia');
    expect(screen.getByText('Glossa mia')).toBeInTheDocument();
    expect(service.create.mock.calls[0].slice(0, 3)).toEqual([{ ...anchor, articleLabel: undefined, version: undefined }, 'Titolo mio', 'Parole mie']);
  });

  it('a double press publishes once', async () => {
    let done!: (value: ArticleDiscussionThread) => void;
    service.create.mockReturnValue(new Promise((resolve) => { done = resolve; }));
    await write();
    fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    done(thread('mia', { isOwner: true }));
    await screen.findByText('Glossa mia');
    expect(service.create).toHaveBeenCalledTimes(1);
  });

  it('opens nothing without the permission', async () => {
    ensurePublishing.mockResolvedValue(null);
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} layout="margin" />);
    fireEvent.click(await screen.findByRole('button', { name: /Scrivi una glossa/ }));
    fireEvent.click((await screen.findAllByRole('button', { name: /^Vota glossa/ }))[0]);
    await waitFor(() => expect(ensurePublishing).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(service.voteThread).not.toHaveBeenCalled();
  });

  it('keeps the words when the network is missing', async () => {
    service.create.mockRejectedValue({ status: 503, message: 'Non pubblicata: manca la rete. Il testo resta qui.', data: { code: 'network_needed' } });
    await write();
    fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    expect(await screen.findByText('Non pubblicata: manca la rete. Il testo resta qui.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Testo della glossa' })).toHaveValue('Parole mie');
  });

  it('with no clear answer looks for it, and looks again before a second press sends', async () => {
    service.create.mockRejectedValue(unknown);
    await write();
    const press = () => fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    const mine = (id: string, extra = {}) => thread(id, { isOwner: true, title: 'Titolo mio', body: 'Parole mie', ...extra });
    // Someone else's same words are not ours.
    service.list.mockResolvedValueOnce(page([...four, thread('altrui', { title: 'Titolo mio', body: 'Parole mie' })]));
    press();
    expect(await screen.findByText(/la pubblicazione non risulta/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Testo della glossa' })).toHaveValue('Parole mie');
    // It cannot be read: nothing is sent.
    service.list.mockRejectedValueOnce(new Error('x'));
    press();
    expect(await screen.findByText(/non so se è stata pubblicata/)).toBeInTheDocument();
    expect(service.create).toHaveBeenCalledTimes(1);
    // It had arrived late: found, never sent again.
    service.list.mockResolvedValueOnce(page([mine('mia'), ...four]));
    press();
    expect(await screen.findByText(/Pubblicata\. Per modificarla/)).toBeInTheDocument();
    expect(service.create).toHaveBeenCalledTimes(1);
  });

  it('another account\'s name is shown before anything is signed with it', async () => {
    service.create.mockResolvedValue(thread('mia', { isOwner: true }));
    await write();
    ensurePublishing.mockResolvedValue({ name: 'Altro Account', glossa: null, reply: null });
    fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    expect(await screen.findByText('Pubblicherai come Altro Account: controlla e premi di nuovo.')).toBeInTheDocument();
    expect(service.create).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    await waitFor(() => expect(service.create).toHaveBeenCalledTimes(1));
  });

  it('dropped with «Annulla» and sent again the same, what may have arrived is looked for first', async () => {
    service.create.mockRejectedValue(unknown);
    service.list.mockResolvedValueOnce(page(four)).mockRejectedValueOnce(new Error('x'));
    await write();
    fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    await screen.findByText(/non so se è stata pubblicata/);
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    fireEvent.click(screen.getByRole('button', { name: /Scrivi una glossa/ }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Titolo della glossa' }), { target: { value: 'Titolo mio' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Testo della glossa' }), { target: { value: 'Parole mie' } });
    service.list.mockResolvedValueOnce(page([thread('mia', { isOwner: true, title: 'Titolo mio', body: 'Parole mie' }), ...four]));
    fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    expect(await screen.findByText(/Pubblicata\. Per modificarla/)).toBeInTheDocument();
    expect(service.create).toHaveBeenCalledTimes(1);
  });

  it('a reply with no clear answer is looked for in its own discussion, not in the list\'s first page', async () => {
    service.comment.mockRejectedValue(unknown);
    service.get.mockResolvedValue({ replies: [{ id: 'r', isOwner: true, body: 'Rispondo', user: { id: 'me', username: 'Avv. Prova' }, createdAt: '2026-12-22T10:00:00Z', voteCount: 0, userVoted: false }] } as never);
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} layout="margin" />);
    fireEvent.click(await screen.findByRole('button', { name: /Glossa a/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Rispondi' }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Scrivi una risposta…' }), { target: { value: 'Rispondo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invia risposta' }));
    expect(await screen.findByText(/Pubblicata\. Per modificarla/)).toBeInTheDocument();
    expect(service.get).toHaveBeenCalledWith('a');
    expect(service.list).toHaveBeenCalledTimes(1);
    expect(service.comment).toHaveBeenCalledTimes(1);
  });

  it('a permission taken away while writing leads to where it is given, the words kept', async () => {
    service.create.mockRejectedValue({ status: 403, message: 'Per pubblicare da questo computer serve il tuo permesso.', data: { code: 'community_write_required' } });
    await write();
    ensurePublishing.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Pubblica' }));
    await waitFor(() => expect(ensurePublishing).toHaveBeenCalledWith({ fresh: true }));
    expect(screen.getByRole('textbox', { name: 'Testo della glossa' })).toHaveValue('Parole mie');
  });

  it('a vote with no clear answer is read back quietly: a reply being written stays, and a failed reading says so', async () => {
    service.voteThread.mockRejectedValue(unknown);
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} layout="margin" />);
    fireEvent.click(await screen.findByRole('button', { name: /Glossa a/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Rispondi' }));
    fireEvent.change(await screen.findByRole('textbox', { name: 'Scrivi una risposta…' }), { target: { value: 'A metà' } });
    fireEvent.click(screen.getAllByRole('button', { name: /^Vota glossa/ })[1]);
    expect(await screen.findByText(/ho riletto i voti/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Scrivi una risposta…' })).toHaveValue('A metà');
    service.list.mockRejectedValueOnce(new Error('x'));
    fireEvent.click(screen.getAllByRole('button', { name: /^Vota glossa/ })[1]);
    expect(await screen.findByText(/non so se il voto è arrivato/)).toBeInTheDocument();
    expect(service.voteThread).toHaveBeenCalledTimes(2);
  });

  it('says before writing that the account cannot sign a glossa', async () => {
    ensurePublishing.mockResolvedValue({ name: 'prova', glossa: { detail: 'Per firmare una glossa serve il profilo con il nome vero', error: 'real_name_required' }, reply: null });
    render(<ArticleDiscussionPanel anchor={anchor} isOpen onClose={vi.fn()} layout="margin" />);
    fireEvent.click(await screen.findByRole('button', { name: /Scrivi una glossa/ }));
    expect(await screen.findByText('Per firmare una glossa serve il profilo con il nome vero')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pubblica' })).toBeDisabled();
  });
});
