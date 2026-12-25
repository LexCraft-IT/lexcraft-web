import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../utils/articleFetchCache', () => ({ fetchArticleForNorma: vi.fn() }));
// The search field asks the server only for what it cannot read itself: «art. 2043 c.c.» it reads.
vi.mock('../../services/legalFetch', () => ({ legalFetch: vi.fn(async () => new Response('{}', { status: 200 })) }));

// Who reads: nobody signed in, unless a test says so (the page asks the session as every page does).
const session = vi.hoisted(() => ({ signedIn: false, accountRead: true, surface: 'web' as 'web' | 'app' | undefined }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: session.signedIn, loading: false, user: session.signedIn && session.accountRead ? { id: 'u1' } : null }) }));
vi.mock('../../hooks/useSurface', () => ({ useSurface: () => session.surface }));

import { fetchArticleForNorma } from '../../utils/articleFetchCache';
import { legalFetch } from '../../services/legalFetch';
import { fixtureText } from '../../utils/__fixtures__/articleTexts';
import { ANONYMOUS_LIMIT_WORDS } from '../../services/api';
import { PublicSearchPage } from './PublicSearchPage';

function open() {
  render(<MemoryRouter><PublicSearchPage /></MemoryRouter>);
}

function ask(words: string) {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Norma' }), { target: { value: words } });
  fireEvent.click(screen.getByRole('button', { name: 'Leggi' }));
}

beforeEach(() => {
  session.signedIn = false;
  session.accountRead = true;
  session.surface = 'web';
  vi.mocked(fetchArticleForNorma).mockReset();
  vi.mocked(legalFetch).mockClear();
});

describe('the norms read without signing in (G-774)', () => {
  it('reads a norm in force from its citation, with the way to sign in in sight', async () => {
    vi.mocked(fetchArticleForNorma).mockResolvedValue({ article_text: fixtureText('nrm-cc-1453'), norma_data: {} as never });
    open();
    expect(screen.getAllByRole('link', { name: 'Accedi' })[0]).toHaveAttribute('href', '/login');
    expect(screen.getByText(/fino a 60 ogni 10 minuti e 300 al giorno/)).toBeInTheDocument();
    ask('art. 1453 c.c.');
    await waitFor(() => expect(fetchArticleForNorma).toHaveBeenCalled());
    const norma = vi.mocked(fetchArticleForNorma).mock.calls[0][0];
    expect(norma.numero_articolo).toBe('1453');
    expect(norma.versione).toBe('vigente');
    expect(await screen.findByText(/Nei contratti con prestazioni corrispettive/)).toBeInTheDocument();
  });

  it('shows the citations of words that hold two, and reads the one chosen', async () => {
    vi.mocked(legalFetch).mockResolvedValueOnce(new Response(JSON.stringify({ recognized: false, parsed: null, identifies_act: false, ambiguous: [
    { name: 'art. 7, l. n. 241 del 1990', parsed: { act_type: 'legge', act_number: '241', date: '1990', article: '7' }, display: 'l. n. 241 del 1990' },
    { name: 'art. 2043 c.c.', parsed: { act_type: 'codice civile', article: '2043' }, display: 'c.c.' },
  ] }), { status: 200 }));
    vi.mocked(fetchArticleForNorma).mockResolvedValue({ article_text: fixtureText('nrm-cc-1453'), norma_data: {} as never });
    open();
    ask('art. 7 l. 241/1990 e art. 2043 c.c.');
    const row = await screen.findByRole('button', { name: 'art. 7, l. n. 241 del 1990' });
    expect(fetchArticleForNorma).not.toHaveBeenCalled();
    fireEvent.click(row);
    await waitFor(() => expect(fetchArticleForNorma).toHaveBeenCalled());
    expect(vi.mocked(fetchArticleForNorma).mock.calls[0][0]).toMatchObject({ numero_atto: '241', numero_articolo: '7' });
  });

  it('says the limit in words and invites to sign in once the server says it is reached', async () => {
    vi.mocked(fetchArticleForNorma).mockRejectedValue(new Error(ANONYMOUS_LIMIT_WORDS.reached));
    open();
    ask('art. 2043 c.c.');
    const limit = await screen.findByRole('alert');
    expect(limit).toHaveTextContent(ANONYMOUS_LIMIT_WORDS.reached);
    // The two ways on, in place of «Riprova», which would only meet the limit again.
    expect(within(limit).getByRole('link', { name: 'Accedi' })).toHaveAttribute('href', '/login');
    expect(within(limit).getByRole('link', { name: 'Registrati' })).toHaveAttribute('href', '/register');
    expect(within(limit).queryByRole('button', { name: 'Riprova' })).toBeNull();
  });

  it('asks for a norm with its article when the words are not one', () => {
    open();
    ask('responsabilità');
    expect(fetchArticleForNorma).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).not.toBeEmptyDOMElement();
  });

  it('sends a signed-in reader to the whole search', () => {
    session.signedIn = true;
    render(<MemoryRouter initialEntries={['/norme']}><Routes><Route path="/norme" element={<PublicSearchPage />} /><Route path="/" element={<p>ricerca intera</p>} /></Routes></MemoryRouter>);
    expect(screen.getByText('ricerca intera')).toBeInTheDocument();
  });

  it('clears the last notice as soon as the words change', () => {
    open();
    ask('responsabilità');
    const said = screen.getByRole('status').textContent;
    expect(said).not.toBe('');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Norma' }), { target: { value: 'art' } });
    expect(screen.getByRole('status').textContent).not.toBe(said);
  });

  it('says the limit when it is reached while the server reads the words', async () => {
    vi.mocked(legalFetch).mockResolvedValueOnce(new Response(JSON.stringify({ code: 'anonymous_limit' }), { status: 429 }));
    open();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Norma' }), { target: { value: 'statuto dei lavoratori art. 18' } });
    await waitFor(() => expect(legalFetch).toHaveBeenCalled(), { timeout: 2000 });
    fireEvent.click(await screen.findByRole('button', { name: 'Leggi' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(ANONYMOUS_LIMIT_WORDS.reached));
  });

  it('reads an article with its suffix as one article', async () => {
    vi.mocked(fetchArticleForNorma).mockResolvedValue({ article_text: fixtureText('nrm-cc-1453'), norma_data: {} as never });
    open();
    ask('art. 615 bis c.p.');
    await waitFor(() => expect(fetchArticleForNorma).toHaveBeenCalled());
    expect(vi.mocked(fetchArticleForNorma).mock.calls[0][0].numero_articolo).toMatch(/^615.?bis$/);
  });

  it('reads one article at a time, never a range', () => {
    open();
    ask('artt. 1-10 c.c.');
    expect(fetchArticleForNorma).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('un articolo alla volta');
  });

  it('stays for a session kept while the account could not be read', () => {
    session.signedIn = true;
    session.accountRead = false;
    open();
    expect(screen.getByRole('heading', { name: 'Cerca una norma' })).toBeInTheDocument();
  });

  it('says in the desktop app that it lives on the web, with the way to sign in', () => {
    session.surface = 'app';
    open();
    expect(screen.getByText(/si usa sul web di LexCraft/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Accedi' })).toHaveAttribute('href', '/login');
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});
