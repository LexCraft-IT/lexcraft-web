import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ForumExploreView } from './ForumExploreView';
import { sharedEnvironmentService } from '../../../services/sharedEnvironmentService';
import type { SharedEnvironment } from '../../../types';

vi.mock('../../../services/sharedEnvironmentService', () => ({
  sharedEnvironmentService: { list: vi.fn() },
}));

const listMock = vi.mocked(sharedEnvironmentService.list);

function makeEnv(id: string, title: string, downloadCount: number): SharedEnvironment {
  return {
    id,
    title,
    description: '',
    content: { dossiers: [], quickNorms: [], customAliases: [], annotations: [], highlights: [] },
    category: 'civil',
    tags: [],
    includeNotes: false,
    includeHighlights: false,
    viewCount: 0,
    downloadCount,
    likeCount: 0,
    currentVersion: 1,
    isActive: true,
    user: { id: 'u1', username: 'mario' },
    userLiked: false,
    isOwner: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

const noop = () => {};

function renderView(overrides: Partial<React.ComponentProps<typeof ForumExploreView>> = {}) {
  return render(
    <ForumExploreView
      environments={[]}
      pagination={{ page: 1, pages: 1, total: 0 }}
      loading={false}
      likingIds={new Set()}
      searchQuery=""
      setSearchQuery={noop}
      category="all"
      setCategory={noop}
      sort="newest"
      setSort={noop}
      onSearchSubmit={(e) => e.preventDefault()}
      onRefresh={noop}
      onPaginate={noop}
      onLike={noop}
      onImport={noop}
      onReport={noop}
      onSuggest={noop}
      onResetFilters={noop}
      {...overrides}
    />
  );
}

describe('ForumExploreView - «I più aggiunti» widget', () => {
  beforeEach(() => {
    listMock.mockReset();
  });

  it('requests the 3 most-downloaded environments and lists them', async () => {
    listMock.mockResolvedValue({
      data: [
        makeEnv('e1', 'Compliance Privacy', 42),
        makeEnv('e2', 'Diritto Civile', 30),
        makeEnv('e3', 'Penale Base', 11),
      ],
      pagination: { page: 1, limit: 3, total: 3, pages: 1 },
    });

    renderView();

    expect(listMock).toHaveBeenCalledWith({ sort: 'mostDownloaded', limit: 3 });

    await waitFor(() => {
      expect(screen.getByText('I più aggiunti')).toBeInTheDocument();
    });
    expect(screen.getByText('Compliance Privacy')).toBeInTheDocument();
    expect(screen.getByText('Diritto Civile')).toBeInTheDocument();
    expect(screen.getByText('Penale Base')).toBeInTheDocument();
    // Each row is a 44 px target on a phone.
    expect(screen.getByText('Compliance Privacy').closest('button')).toHaveClass('min-h-[44px]', 'md:min-h-0');
  });

  it('hides the widget when no environment has downloads', async () => {
    listMock.mockResolvedValue({
      data: [makeEnv('e1', 'Nuovo Ambiente', 0)],
      pagination: { page: 1, limit: 3, total: 1, pages: 1 },
    });

    renderView();

    await waitFor(() => expect(listMock).toHaveBeenCalled());
    await waitFor(() => {
      expect(screen.queryByText('I più aggiunti')).not.toBeInTheDocument();
    });
  });
});

// 44 px on a phone, the design's own size from `md` (spec 2026-10-18-redesign-inchiostro, §7).
describe('ForumExploreView - touch targets on a phone', () => {
  beforeEach(() => {
    listMock.mockReset();
    listMock.mockResolvedValue({ data: [], pagination: { page: 1, limit: 3, total: 0, pages: 0 } });
  });

  it('gives the icon-only refresh button a name and 44 × 44 px', () => {
    renderView();
    expect(screen.getByRole('button', { name: "Aggiorna l'elenco" })).toHaveClass('min-h-11', 'min-w-11', 'md:min-h-9', 'md:min-w-9');
  });

  it('gives «Azzera filtri» of an empty search 44 px', () => {
    renderView({ searchQuery: 'privacy' });
    expect(screen.getByRole('button', { name: 'Azzera filtri' })).toHaveClass('min-h-11', 'md:min-h-9');
  });
});

// LC114: the order a choice in a row (as «Ordina» in Pratiche), the category the common menu; no menu made by hand
// over the content any more.
describe('ForumExploreView - the order and the category', () => {
  beforeEach(() => {
    listMock.mockReset();
    listMock.mockResolvedValue({ data: [], pagination: { page: 1, limit: 3, total: 0, pages: 0 } });
  });

  it('draws the order as a small row of three choices, the chosen one alone in the Tab order', () => {
    renderView({ sort: 'popular' });
    const order = screen.getByRole('radiogroup', { name: 'Ordina i dossier pubblici' });
    const choices = within(order).getAllByRole('radio');
    expect(choices.map((choice) => choice.textContent)).toEqual(['Recenti', 'Popolari', 'Aggiunti']);
    expect(choices[1]).toHaveAttribute('aria-checked', 'true');
    expect(choices.map((choice) => choice.tabIndex)).toEqual([-1, 0, -1]);
    // `size="sm"`: each choice 44 px on a phone (the row 44, no track round it), 32 inside a row of 36 from md.
    expect(choices[1]).toHaveClass('min-h-11', 'md:min-h-8');
    expect(order).toHaveClass('md:p-0.5');
    expect(order).not.toHaveClass('p-0.5');
  });

  it('moves the order with the arrows, Home and End', () => {
    const setSort = vi.fn();
    renderView({ sort: 'newest', setSort });
    const current = screen.getByRole('radio', { name: 'Recenti' });
    fireEvent.keyDown(current, { key: 'ArrowRight' });
    expect(setSort).toHaveBeenLastCalledWith('popular');
    fireEvent.keyDown(current, { key: 'End' });
    expect(setSort).toHaveBeenLastCalledWith('mostDownloaded');
    fireEvent.keyDown(current, { key: 'ArrowLeft' });
    expect(setSort).toHaveBeenLastCalledWith('mostDownloaded');
  });

  it('chooses the category in the common menu, «Tutte» first', () => {
    const setCategory = vi.fn();
    renderView({ setCategory });
    const menu = screen.getByRole('combobox', { name: 'Filtra per categoria' });
    expect(menu.tagName).toBe('SELECT');
    expect(within(menu).getAllByRole('option')[0]).toHaveValue('all');
    fireEvent.change(menu, { target: { value: 'penal' } });
    expect(setCategory).toHaveBeenCalledWith('penal');
  });

  it('puts nothing over the content: no veil, no menu that opens', () => {
    renderView();
    expect(document.querySelector('.fixed')).toBeNull();
    expect(screen.queryByRole('button', { expanded: false })).toBeNull();
  });
});

// The community's dossiers first, the Forum's reason; VisuaLex's packs after them (S7a).
describe('ForumExploreView - the order of the page', () => {
  const original = window.matchMedia;
  const setDesktop = (matches: boolean) => {
    window.matchMedia = ((query: string) => ({
      matches, media: query, onchange: null, addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  };
  const five = ['a', 'b', 'c', 'd', 'e'].map((id) => makeEnv(id, `Dossier ${id}`, 0));
  const follows = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

  beforeEach(() => {
    listMock.mockReset();
    listMock.mockResolvedValue({ data: [], pagination: { page: 1, limit: 3, total: 0, pages: 0 } });
  });
  afterEach(() => {
    window.matchMedia = original;
  });

  it('draws the community\'s dossiers in one grid, three columns from xl, with no ready-made pack among them', () => {
    for (const desktop of [true, false]) {
      setDesktop(desktop);
      const { unmount } = renderView({ environments: five, pagination: { page: 1, pages: 1, total: 5 } });
      const cards = screen.getAllByRole('article');
      expect(cards).toHaveLength(5);
      expect(cards[0].parentElement).toHaveClass('grid-cols-1', 'md:grid-cols-2', 'xl:grid-cols-3');
      expect(new Set(cards.map((card) => card.parentElement)).size).toBe(1);
      expect(cards[0]).toHaveClass('h-full', 'flex-col');
      expect(cards[0]).toHaveAttribute('id', 'tour-forum-card');
      // Only what people published: nothing of LexCraft's own ready-made dossiers.
      expect(screen.queryByText('Pronti da LexCraft')).toBeNull();
      expect(screen.queryByRole('region', { name: 'Pronti da LexCraft' })).toBeNull();
      unmount();
    }
  });

  // The order, the category or a page asks again: the cards on screen stay, dimmed, until the new ones come.
  it('keeps the cards and their count on screen while a new read travels, no skeleton', () => {
    setDesktop(true);
    const base = { environments: five, pagination: { page: 1, pages: 1, total: 5 } };
    const { container, rerender } = renderView(base);
    const first = screen.getAllByRole('article')[0];
    rerender(
      <ForumExploreView
        {...base} loading likingIds={new Set<string>()} searchQuery="" setSearchQuery={noop} category="all" setCategory={noop}
        sort="popular" setSort={noop} onSearchSubmit={(e) => e.preventDefault()} onRefresh={noop} onPaginate={noop} onLike={noop}
        onImport={noop} onReport={noop} onSuggest={noop} onResetFilters={noop}
      />,
    );
    // The same card, not drawn again; the count stays; no placeholder.
    expect(screen.getAllByRole('article')[0]).toBe(first);
    expect(screen.getByText('5 dossier pubblicati')).toBeInTheDocument();
    expect(container.querySelector('.motion-safe\\:animate-pulse')).toBeNull();
    // Busy and dimmed, and not to be clicked while it waits.
    const wrapper = first.parentElement!.parentElement!;
    expect(wrapper).toHaveAttribute('aria-busy', 'true');
    expect(wrapper).toHaveClass('opacity-60', 'pointer-events-none');
  });

  // P1: the count's line came with the read and moved the cards down 44 px (CLS 0.12 on a phone), and the cards held in
  // place were shorter than those that came (0.04 at 1920).
  it('keeps the count\'s line, empty, and cards of the final height while the read travels, so nothing moves when it comes', () => {
    setDesktop(true);
    const { container, unmount } = renderView({ loading: true, environments: [], pagination: { page: 1, pages: 1, total: 0 } });
    const held = container.querySelector('p[aria-hidden]');
    expect(held).toHaveClass('h-5');
    expect(held).toHaveTextContent('');
    expect(screen.queryByText(/dossier pubblicat/)).toBeNull();
    const placeholder = container.querySelector('.motion-safe\\:animate-pulse');
    expect(placeholder).toHaveClass('min-h-[16.75rem]', 'md:min-h-[15.25rem]');
    unmount();
    const loaded = renderView({ environments: five, pagination: { page: 1, pages: 1, total: 5 } });
    expect(screen.getByText('5 dossier pubblicati')).toHaveClass('text-sm');
    expect(loaded.container.querySelector('p[aria-hidden].h-5')).toBeNull();
  });

  it('heads the community\'s dossiers, for a screen reader, and «I più aggiunti» under them', async () => {
    setDesktop(true);
    listMock.mockResolvedValue({ data: [makeEnv('t1', 'Uno', 4)], pagination: { page: 1, limit: 3, total: 1, pages: 1 } });
    renderView({ environments: five, pagination: { page: 1, pages: 1, total: 5 } });
    expect(screen.getByRole('heading', { level: 2, name: 'Dalla comunità' })).toHaveClass('sr-only');
    const top = await screen.findByRole('heading', { level: 2, name: 'I più aggiunti' });
    expect(follows(screen.getAllByRole('article')[4], top)).toBe(true);
  });

  // LC24: the empty Forum is one quiet line; «Pubblica un dossier» is the page header's, not the view's.
  it('shows the empty Forum\'s one line, with no button of its own and no ready-made dossiers', () => {
    for (const desktop of [true, false]) {
      setDesktop(desktop);
      const { unmount } = renderView();
      const empty = screen.getByText(/^Ancora nessun dossier pubblicato dalla comunità:/);
      expect(empty.tagName).toBe('P');
      expect(screen.queryByRole('button', { name: 'Pubblica un dossier' })).toBeNull();
      expect(screen.queryByRole('region', { name: 'Pronti da LexCraft' })).toBeNull();
      unmount();
    }
  });
});
