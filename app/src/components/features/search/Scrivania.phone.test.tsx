// The Scrivania on a phone (M1): no keyboard shortcut on a touch screen, the examples as pills in one sideways row,
// the page's 16 px margin, the block centred when it is shorter than the window.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { appStore } from '../../../store/useAppStore';
// The desk's blocks read the server: none here, but where a test gives rows.
const getHistory = vi.fn();
vi.mock('../../../services/historyService', () => ({ getHistory: (...a: unknown[]) => getHistory(...a) }));
vi.mock('../../../services/authService', () => ({ isSessionKnown: () => true, isAuthenticated: () => true }));
vi.mock('../../../services/notificationService', () => ({ notificationService: { getNormaChanges: () => Promise.resolve([]), markNormaChangesRead: vi.fn() } }));
import { Scrivania } from './Scrivania';

// The desktop app: «Analizza documento» is the app's (G-775).
vi.mock('../../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => true, useDesktopAppAnswer: () => true, desktopAppAnswer: () => Promise.resolve(true), _resetInDesktopAppForTests: () => {} }));

beforeEach(() => {
  getHistory.mockReset().mockResolvedValue([]);
  appStore.setState({ dossiers: [], quickNorms: [] });
});

const renderPage = () => render(<MemoryRouter><Scrivania /></MemoryRouter>);

describe('the Scrivania on a phone', () => {
  it('drops «o premi ⌘K da qualsiasi pagina» on a touch screen', () => {
    renderPage();
    expect(screen.getByText('⌘K').parentElement).toHaveClass('[@media(pointer:coarse)]:hidden');
  });

  it('keeps the page\'s 16 px margin and starts under the field, not centred in the window (LC38)', () => {
    const { container } = renderPage();
    expect(container.firstElementChild).toHaveClass('max-md:w-auto', 'max-md:px-0', 'max-md:pt-6');
    expect(container.firstElementChild).not.toHaveClass('max-md:justify-center');
    // The reader's column has no padding below md since R3b: taking 16 px back would put the page on the screen's edges.
    expect(container.firstElementChild).not.toHaveClass('max-md:-mx-4');
  });

  it('has no second way to the search on a phone: the field is right above (LC38)', () => {
    renderPage();
    expect(screen.getByRole('button', { name: 'Inizia una ricerca' }).parentElement).toHaveClass('max-md:hidden');
  });
});

// Luca 27-11: the link «Analizza un documento» gives way to a box that lays a study table; no «Rassegne», no examples.
describe('the Scrivania\'s document box', () => {
  it('is a box to drop or choose a document, at every width, and says the document stays in the browser', () => {
    renderPage();
    expect(screen.getByRole('button', { name: /Trascina qui il documento|Scegli un documento/ })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Il documento e le citazioni restano nel browser.');
    expect(screen.queryByRole('link', { name: 'Analizza un documento' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Esempi di ricerca' })).toBeNull();
  });
});

describe('Scrivania — «Gestisci» of the frequent searches (LC84)', () => {
  it('asks for Impostazioni at its quick norms', () => {
    appStore.setState({ settingsRequest: null });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Gestisci/ }));
    expect(appStore.getState().settingsRequest).toEqual({ section: 'norme-rapide' });
    appStore.setState({ settingsRequest: null });
  });
});

// L-87: the last five rows of the Cronologia, and the way to the whole page.
describe('«Letto di recente» on the Scrivania', () => {
  const row = (i: number) => ({ id: `n${i}`, act_type: 'codice civile', decision_key: null, article: String(2040 + i), created_at: '2026-11-26T10:00:00.000Z' });

  it('piles the last six rows, nothing under them, and links to the Cronologia (Luca 28-11)', async () => {
    getHistory.mockResolvedValue([1, 2, 3, 4, 5, 6, 7].map(row));
    renderPage();
    const block = (await screen.findByRole('heading', { name: 'Letto di recente' })).closest('section')!;
    expect(within(block).getAllByRole('listitem')).toHaveLength(6);
    expect(within(block).getByRole('link', { name: 'Tutta la cronologia' })).toHaveAttribute('href', '/history');
  });

  it('«Lista» shows the longer history, a text read twice once (Luca 27-11)', async () => {
    getHistory.mockResolvedValue([...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map(row), { ...row(1), id: 'again' }]);
    renderPage();
    const block = (await screen.findByRole('heading', { name: 'Letto di recente' })).closest('section')!;
    fireEvent.click(within(block).getByRole('tab', { name: 'Lista' }));
    expect(within(block).getAllByRole('listitem')).toHaveLength(15);
    expect(within(block).getAllByText('art. 2041 c.c.')).toHaveLength(1);
  });

  it('draws nothing when the history is empty', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Ricerche frequenti' });
    expect(screen.queryByRole('heading', { name: 'Letto di recente' })).toBeNull();
  });
});

// Luca 28-11: «Riprendi» is drawn in Work with practices that carry no kind, and stays, empty, when there are none.
describe('Scrivania — «Riprendi»', () => {
  it('lists the practices of Work, kind or none', async () => {
    appStore.setState({
      dossiers: [
        { id: 'd1', title: 'Pratica senza tipo', createdAt: '2026-11-01T10:00:00Z', items: [] },
        { id: 'd2', title: 'Pratica con tipo', createdAt: '2026-11-02T10:00:00Z', items: [], kind: 'lavoro' },
      ],
    });
    renderPage();
    const block = (await screen.findByRole('heading', { name: 'Riprendi' })).closest('section')!;
    expect(within(block).getByText('Pratica senza tipo')).toBeInTheDocument();
    expect(within(block).getByText('Pratica con tipo')).toBeInTheDocument();
  });

  it('with none says so and points to Pratiche', async () => {
    renderPage();
    const block = (await screen.findByRole('heading', { name: 'Riprendi' })).closest('section')!;
    expect(within(block).getByText(/Nessuna pratica in corso/)).toBeInTheDocument();
    expect(within(block).getByRole('link', { name: 'Vai a Pratiche' })).toHaveAttribute('href', '/pratiche');
  });
});
