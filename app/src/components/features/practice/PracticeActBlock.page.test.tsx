import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { DndContext } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';

// The window's width, as the reader asks it: wide (1100 px and more), «A margine» stands beside the text.
const wide = vi.hoisted(() => ({ value: true }));
vi.mock('../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true, isDesktopViewport: () => true, useMediaQuery: () => wide.value }));
vi.mock('../../../spike/variante', async (importOriginal) => ({ ...(await importOriginal<object>()), useVariante: () => 'b' }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: false }) }));
vi.mock('../../../services/legalFetch', () => ({ legalFetch: vi.fn() }));
vi.mock('../../../utils/actStructureCache', () => ({
  fetchActTree: () => Promise.resolve({ articles: [], metadata: { annexes: [] } }),
  fetchActRubriche: () => Promise.resolve({ rubriche: {}, abrogati: [], parts: [] }),
}));
vi.mock('../../../services/articleDiscussionService', () => ({
  articleDiscussionService: {
    list: vi.fn().mockResolvedValue({ data: [], pagination: { page: 1, limit: 20, total: 0, pages: 1 } }),
    listPassages: vi.fn().mockResolvedValue([]),
    create: vi.fn(), comment: vi.fn(), report: vi.fn(), voteThread: vi.fn(), voteComment: vi.fn(), setPassageReleased: vi.fn(),
  },
}));
vi.mock('../../../services/studiaService', () => ({ studiaService: { forArticle: () => Promise.resolve([]) } }));
vi.mock('../../../services/authService', () => ({ isSessionKnown: () => true, isAuthenticated: () => true }));
vi.mock('../../../services/notificationService', () => ({ notificationService: { checkNorma: vi.fn().mockResolvedValue({ changed: false }) } }));
vi.mock('../../../features/merlt/useMerltFeatures', () => ({
  useMerltFeatures: () => ({ canContribute: false, qaAskable: false, consentLevel: 'none', merltEnabled: false }),
}));
vi.mock('../../../plugins/PluginSlot', () => ({ PluginSlot: () => null }));
vi.mock('../dossier/AddToDossierPopover', () => ({ AddToDossierPopover: () => null }));
vi.mock('../workspace/LazyStudyMode', () => ({ LazyStudyMode: () => null }));
// The index of the case law, as the page drives it: drawn under the text, open or not as the margin's voice says.
vi.mock('../search/CaseLawSection', () => ({
  CaseLawSection: ({ open, embedded, onOpenChange }: { open?: boolean; embedded?: boolean; onOpenChange?: (open: boolean) => void }) => (
    <div data-testid="caselaw" data-open={String(open)} data-embedded={String(Boolean(embedded))}>
      {/* The section's own heading, which closes it from inside. */}
      <button type="button" onClick={() => onOpenChange?.(false)}>Giurisprudenza (titolo)</button>
    </div>
  ),
}));

import { appStore, useAppStore } from '../../../store/useAppStore';
import { CC_RD, article } from '../../../utils/__fixtures__/savedWorkspaces';
import { PracticeActBlock } from './PracticeActBlock';

const TEXT = 'Art. 2043\n\n(Risarcimento per fatto illecito).\n\nQualunque fatto doloso o colposo obbliga a risarcire il danno, '
  + 'salvo quanto previsto dall\'art. 185 c.p. e dall\'art. 185 c.p. per il reato.';
const withText = (n: string) => {
  const a = article(CC_RD, n);
  return { ...a, norma_data: { ...a.norma_data, urn: `urn:nir:stato:regio.decreto:1942-03-16;262:2~art${n}` }, article_text: TEXT.replace('2043', n) };
};

function Block({ practiceId, actId }: { practiceId: string; actId: string }) {
  const held = useAppStore((st) => st.practices.find((p) => p.id === practiceId)?.acts.find((a) => a.id === actId));
  if (!held) return null;
  return (
    <MemoryRouter>
      <DndContext>
        <SortableContext items={[actId]}>
          <PracticeActBlock practiceId={practiceId} act={held} onViewPdf={vi.fn()} onCrossReference={vi.fn()} layout="overview" inTabs />
        </SortableContext>
      </DndContext>
    </MemoryRouter>
  );
}

function open(numbers: string[]) {
  const { practiceId, actId } = appStore.getState().addArticlesToPractice(null, CC_RD, numbers.map(withText));
  return { ...render(<Block practiceId={practiceId} actId={actId} />), practiceId };
}
// By its mark, not by its role: closed by the reader it is hidden, and a hidden landmark has no name to be found by.
const margin = () => document.querySelector<HTMLElement>('aside[data-panel]')!;
const tools = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-head-tools]')!;
const voices = () => within(margin()).getAllByRole('button', { hidden: true }).filter((b) => b.hasAttribute('aria-expanded') && b.closest('h3'));

beforeEach(() => {
  wide.value = true;
  window.sessionStorage.clear();
  appStore.setState({
    practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null, readingBackStack: [],
    structureWindow: { blockId: null }, highlights: [], annotations: [], bookmarks: [],
    loadAnnotationsForArticle: vi.fn(), loadHighlightsForArticle: vi.fn(),
  });
});

describe('The article\'s page in the act\'s sheet (R4, R5)', () => {
  it('the bar is six tools on the act\'s one line: nothing else stands on it', () => {
    const { container } = open(['2043']);
    const names = within(tools(container)).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(names).toEqual([
      'Evidenziatore (giallo)', 'Colore dell’evidenziatore', 'Strumento nota (nota personale)', 'Strumento nota (glossa)',
      'Al dossier', 'Altre azioni sull’articolo', 'A margine',
    ]);
    // The act's PDF and its removal left the line (the tab's ✕ takes the act off the table too).
    const bar = container.querySelector<HTMLElement>('[data-banco-bar]')!;
    expect(within(bar).queryByRole('button', { name: 'Esporta PDF della norma' })).toBeNull();
    expect(within(bar).queryByRole('button', { name: "Rimuovi l'atto" })).toBeNull();
  });

  it('opens the page on its frontispiece, first in the column and out of the text\'s root (R1, rule 23)', () => {
    const { container } = open(['2043']);
    const front = container.querySelector<HTMLElement>('[data-article-front]')!;
    expect(front).not.toBeNull();
    expect(front.querySelector('[data-article-act]')).toHaveTextContent(/Codice civile/i);
    expect(front.closest('.vlx-art')).toBeNull();
    expect(container.querySelector('[data-reading-column]')!.firstElementChild).toBe(front);
  });

  it('puts the state line under the rubrica, in a place of the page\'s own between two blocks (R1, rule 23)', async () => {
    const { container } = open(['2043']);
    await waitFor(() => expect(container.querySelector('[data-article-state]')?.closest('[data-reader-slot]')).not.toBeNull());
    const slot = container.querySelector('[data-article-state]')!.closest('[data-reader-slot]')!;
    expect(slot.previousElementSibling).toHaveClass('vlx-rubrica');
    expect(container.querySelector('[data-article-front] [data-article-state]')).toBeNull();
  });

  it('«Le tue note» shows its line and no field until one is asked (Guglielmo, 16 Dec)', () => {
    const { container } = open(['2043']);
    const voice = container.querySelector<HTMLElement>('[data-margin-voice="notes"]')!;
    expect(within(voice).queryByRole('textbox')).toBeNull();
    fireEvent.click(within(voice).getByRole('button', { name: 'Scrivi una nota' }));
    const field = within(voice).getByRole('textbox');
    // left empty, it closes again
    fireEvent.blur(field);
    expect(within(voice).queryByRole('textbox')).toBeNull();
    // saved, it closes too, and the way to write another comes back
    fireEvent.click(within(voice).getByRole('button', { name: 'Scrivi una nota' }));
    fireEvent.change(within(voice).getByRole('textbox'), { target: { value: 'Una nota libera' } });
    fireEvent.keyDown(within(voice).getByRole('textbox'), { key: 'Enter', metaKey: true });
    expect(within(voice).queryByRole('textbox')).toBeNull();
    expect(within(voice).getByRole('button', { name: 'Scrivi una nota' })).toBeInTheDocument();
  });

  it('«Altre azioni» lists the article\'s own, then the act\'s', () => {
    const { container } = open(['2043']);
    fireEvent.click(within(tools(container)).getByRole('button', { name: 'Altre azioni sull’articolo' }));
    const entries = within(within(tools(container)).getByRole('menu')).getAllByRole('menuitem').map((i) => i.textContent);
    expect(entries.slice(-2)).toEqual(['Esporta PDF della norma', "Rimuovi l'atto"]);
    expect(entries).toContain('Copia');
    expect(entries.indexOf('Copia')).toBeLessThan(entries.indexOf('Esporta PDF della norma'));
  });

  it('with more articles on the table, the row\'s commands are entries too, and the row draws no line of its own', () => {
    const { container } = open(['2043', '2044']);
    fireEvent.click(within(tools(container)).getByRole('button', { name: 'Altre azioni sull’articolo' }));
    const entries = within(within(tools(container)).getByRole('menu')).getAllByRole('menuitem').map((i) => i.textContent);
    expect(entries.slice(-4)).toEqual(['Apri accanto', 'Togli dal tavolo', 'Esporta PDF della norma', "Rimuovi l'atto"]);
    expect(screen.queryByRole('button', { name: /^Togli dal tavolo/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Apri accanto/ })).toBeNull();
  });

  it('on a wide window «A margine» is a column of voices beside the text, every one open', () => {
    open(['2043']);
    expect(screen.getByRole('complementary', { name: 'A margine dell’articolo' })).toBe(margin());
    expect(margin()).toHaveAttribute('data-margin', 'beside');
    expect(within(margin()).queryByRole('tab')).toBeNull();
    expect(voices().map((v) => v.getAttribute('aria-label') ?? v.textContent)).toEqual([
      'Giurisprudenza', 'Rinvii ad altri atti, 1', 'Glosse0', 'Le tue note0', 'Schede di studio', 'Vigenza',
    ]);
    for (const voice of voices()) expect(voice).toHaveAttribute('aria-expanded', 'true');
  });

  it('lists the norms of other acts the text cites, each once with how often', () => {
    open(['2043']);
    const voice = margin().querySelector<HTMLElement>('[data-margin-voice="references"]')!;
    const rows = within(voice).getAllByRole('listitem').map((li) => li.textContent);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatch(/185/);
    expect(rows[0]).toMatch(/2 volte$/);
  });

  it('«Giurisprudenza» opens the whole index under the text, and says when it is open', () => {
    open(['2043']);
    const voice = margin().querySelector<HTMLElement>('[data-margin-voice="caselaw"]')!;
    // The index is the page's, under the text: never squeezed in the margin.
    expect(within(margin()).queryByTestId('caselaw')).toBeNull();
    expect(screen.getByTestId('caselaw')).toHaveAttribute('data-open', 'false');
    fireEvent.click(within(voice).getByRole('button', { name: 'Cerca le decisioni' }));
    expect(screen.getByTestId('caselaw')).toHaveAttribute('data-open', 'true');
    expect(within(voice).getByText('L’indice è aperto sotto il testo, con i filtri.')).toBeInTheDocument();
    fireEvent.click(within(voice).getByRole('button', { name: 'Chiudi l’indice' }));
    expect(screen.getByTestId('caselaw')).toHaveAttribute('data-open', 'false');
  });

  it('the bar\'s switch and ⌘. close the column and bring it back, its voices as they were', () => {
    const { container } = open(['2043']);
    const toggle = () => within(tools(container)).getByRole('button', { name: 'A margine' });
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(margin()).not.toBeVisible();
    // The text takes the room it left (the wider measure in `index.css`), and gives it back when the margin opens.
    expect(container.querySelector('[data-reading-page]')).toHaveAttribute('data-margin-closed');
    // Any other key with ⌘, or the dot alone, is not the margin's.
    fireEvent.keyDown(window, { key: '.' });
    fireEvent.keyDown(window, { key: ',', metaKey: true });
    expect(margin()).not.toBeVisible();
    fireEvent.keyDown(window, { key: '.', metaKey: true });
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(margin()).toBeVisible();
    expect(container.querySelector('[data-reading-page]')).not.toHaveAttribute('data-margin-closed');
    fireEvent.keyDown(window, { key: '.', ctrlKey: true });
    expect(margin()).not.toBeVisible();
    act(() => { fireEvent.click(toggle()); });
    expect(margin()).toBeVisible();
  });

  it('on a narrower window the voices come under the text, closed, and there is no switch (G-740)', () => {
    wide.value = false;
    const { container } = open(['2043']);
    expect(margin()).toHaveAttribute('data-margin', 'below');
    for (const voice of voices()) expect(voice).toHaveAttribute('aria-expanded', 'false');
    expect(within(tools(container)).queryByRole('button', { name: 'A margine' })).toBeNull();
    // The margin comes after the text's column in the page.
    const column = container.querySelector('[data-reading-column]')!;
    expect(column.compareDocumentPosition(margin()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // ⌘. has nothing to close there.
    fireEvent.keyDown(window, { key: '.', metaKey: true });
    expect(margin()).toBeVisible();
  });

  it('what the reader closes stays closed on the next article read', () => {
    const first = open(['2043']);
    const cards = () => voices().find((v) => v.textContent === 'Schede di studio')!;
    fireEvent.click(cards());
    expect(cards()).toHaveAttribute('aria-expanded', 'false');
    first.unmount();
    appStore.setState({ practices: [], practiceRows: {} });
    open(['2044']);
    expect(cards()).toHaveAttribute('aria-expanded', 'false');
    expect(voices()[0]).toHaveAttribute('aria-expanded', 'true');
  });

  it('remembers the index for the host, opened or closed from the voice', () => {
    const { practiceId } = open(['2043']);
    const key = `visualex:case-law-open:${practiceId}`;
    const voice = margin().querySelector<HTMLElement>('[data-margin-voice="caselaw"]')!;
    fireEvent.click(within(voice).getByRole('button', { name: 'Cerca le decisioni' }));
    expect(window.sessionStorage.getItem(key)).toBe('1');
    fireEvent.click(within(voice).getByRole('button', { name: 'Chiudi l’indice' }));
    expect(window.sessionStorage.getItem(key)).toBe('0');
  });

  it('closed from its own heading, the index gives the focus to the voice that opens it, never to the page', async () => {
    open(['2043']);
    const voice = margin().querySelector<HTMLElement>('[data-margin-voice="caselaw"]')!;
    fireEvent.click(within(voice).getByRole('button', { name: 'Cerca le decisioni' }));
    const heading = screen.getByRole('button', { name: 'Giurisprudenza (titolo)' });
    heading.focus();
    fireEvent.click(heading);
    expect(screen.getByTestId('caselaw')).toHaveAttribute('data-open', 'false');
    await waitFor(() => expect(within(voice).getByRole('button', { name: 'Cerca le decisioni' })).toHaveFocus());
  });

  it('closing the column while writing in it moves the focus to the switch; what was written stays', () => {
    const { container } = open(['2043']);
    fireEvent.click(within(margin()).getByRole('button', { name: 'Scrivi una nota' }));
    const field = within(margin()).getByPlaceholderText('Aggiungi una nota…');
    fireEvent.change(field, { target: { value: 'una nota a metà' } });
    field.focus();
    fireEvent.keyDown(window, { key: '.', metaKey: true });
    expect(margin()).not.toBeVisible();
    expect(within(tools(container)).getByRole('button', { name: 'A margine' })).toHaveFocus();
    fireEvent.keyDown(window, { key: '.', metaKey: true });
    expect(within(margin()).getByPlaceholderText('Aggiungi una nota…')).toHaveValue('una nota a metà');
  });
});
