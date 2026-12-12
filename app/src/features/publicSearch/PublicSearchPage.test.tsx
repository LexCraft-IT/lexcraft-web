import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../utils/articleFetchCache', () => ({ fetchArticleForNorma: vi.fn() }));
// The search field asks the server only for what it cannot read itself: «art. 2043 c.c.» it reads.
vi.mock('../../services/legalFetch', () => ({ legalFetch: vi.fn(async () => new Response('{}', { status: 200 })) }));

import { fetchArticleForNorma } from '../../utils/articleFetchCache';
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
  vi.mocked(fetchArticleForNorma).mockReset();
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

  it('says the limit in words and invites to sign in once the server says it is reached', async () => {
    vi.mocked(fetchArticleForNorma).mockRejectedValue(new Error(ANONYMOUS_LIMIT_WORDS.reached));
    open();
    ask('art. 2043 c.c.');
    expect(await screen.findByText(ANONYMOUS_LIMIT_WORDS.reached)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Accedi/ }).length).toBeGreaterThan(0);
  });

  it('asks for a norm with its article when the words are not one', () => {
    open();
    ask('responsabilità');
    expect(fetchArticleForNorma).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).not.toBeEmptyDOMElement();
  });
});
