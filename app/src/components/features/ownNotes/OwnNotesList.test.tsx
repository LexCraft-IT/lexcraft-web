import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.hoisted(() => vi.fn());
vi.mock('../../../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/api')>();
  return { ...actual, apiClient: { ...actual.apiClient, post, get: vi.fn().mockResolvedValue({ data: [] }) } };
});
vi.mock('../../../services/historyService', () => ({ getHistory: vi.fn().mockResolvedValue([]), deleteHistoryItem: vi.fn(), clearHistory: vi.fn() }));
vi.mock('../history/NormaChangesSection', () => ({ NormaChangesSection: () => null }));

import type { OwnNote } from '../../../services/ownNotesService';
import { appStore } from '../../../store/useAppStore';
import { currentAskedNote, forgetAskedNote } from '../../../utils/askedNote';
import { HistoryView } from '../history/HistoryView';

const snippet = (text: string, ranges: Array<[number, number]> = []) => ({ text, ranges, cutStart: false, cutEnd: false });
const note: OwnNote = {
  kind: 'note', id: 'n1', normaKey: 'codice-civile--2043::art::2043', createdAt: '2026-12-25T09:00:00.000Z', color: null,
  text: snippet('Nesso di causalità: verificare', [[0, 18]]), passage: snippet('cagiona ad altri'),
};
const general: OwnNote = { ...note, id: 'n2', normaKey: 'codice-civile--2051::art::2051', text: snippet('caso fortuito'), passage: null };
const highlight: OwnNote = { ...note, kind: 'highlight', id: 'h1', normaKey: 'cassazione:civile:20943:2022::art::', color: 'green', text: snippet('del nesso di causalità', [[4, 22]]), passage: null };
const unknown: OwnNote = { ...note, id: 'n3', normaKey: 'ordinanza-sindacale--12--4::art::4' };
const page = (items: OwnNote[], next: string | null = null) => ({ data: { items, next } });

function Where() { const at = useLocation(); return <span data-testid="where">{at.pathname + at.search}</span>; }
const mount = (path = '/history?mostra=note') => render(<MemoryRouter initialEntries={[path]}><HistoryView /><Where /></MemoryRouter>);
const type = (words: string) => fireEvent.change(screen.getByRole('textbox', { name: 'Cerca nelle tue note' }), { target: { value: words } });

beforeEach(() => { post.mockReset(); appStore.setState({ practices: [], activePracticeId: null, phoneReader: null }); });
afterEach(() => { forgetAskedNote(); vi.restoreAllMocks(); });

describe('the Cronologia\'s «Note» (G-877)', () => {
  it('is the fourth filter, and lists what each row is, on what, on which passage, and when', async () => {
    post.mockResolvedValue(page([note, general, highlight]));
    mount('/history');
    fireEvent.click(await screen.findByRole('radio', { name: 'Note' }));
    const rows = (await screen.findAllByRole('button', { name: /25 dic\. 2026/ })).map((r) => r.textContent);
    expect(rows).toEqual([
      expect.stringMatching(/^Notaart\. 2043 c\.c\.Nesso di causalità: verificaresul passo «cagiona ad altri»/),
      expect.stringMatching(/^Notaart\. 2051 c\.c\.caso fortuitonota generale, senza passo/),
      expect.stringMatching(/^EvidenziatoCass\. civ\., n\. 20943\/2022del nesso di causalitàin verde/),
    ]);
    expect([...document.querySelectorAll('mark')].map((m) => m.textContent)).toEqual(['Nesso di causalità', 'nesso di causalità']);
    expect(screen.getByTestId('where')).toHaveTextContent('/history?mostra=note');
  });

  it('sends the words in the body once they stand still, and never puts them in the address', async () => {
    post.mockResolvedValue(page([note]));
    mount();
    await screen.findByText('art. 2043 c.c.');
    type('Ros'); type('Rossi');
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]).toEqual(['/annotations/search', { words: 'Rossi' }, { signal: expect.any(AbortSignal) }]);
    expect(post.mock.calls[0][2].signal.aborted).toBe(true);
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/history\?mostra=note$/);
  });

  it('opens a norm\'s note and a decision\'s highlight where they are', async () => {
    const triggerSearch = vi.fn();
    appStore.setState({ triggerSearch });
    post.mockResolvedValue(page([note, highlight]));
    const first = mount();
    fireEvent.click(await screen.findByRole('button', { name: /art\. 2043/ }));
    expect(triggerSearch).toHaveBeenCalledWith(expect.objectContaining({ act_type: 'codice civile', article: '2043', version: 'vigente' }));
    expect(currentAskedNote()).toMatchObject({ kind: 'note', id: 'n1' });
    expect(screen.getByTestId('where').textContent).toBe('/');
    first.unmount();
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /20943/ }));
    expect(appStore.getState().practices.flatMap((p) => p.decisions.map((d) => d.reference.numero))).toEqual([20943]);
    expect(currentAskedNote()).toMatchObject({ kind: 'highlight', id: 'h1' });
  });

  it('shows an article already on the table without searching it again', async () => {
    const triggerSearch = vi.fn();
    const norma = { tipo_atto: 'codice civile', data: '', numero_articolo: '2043' };
    appStore.getState().addArticlesToPractice(null, norma, [{ norma_data: norma, article_text: 'Art. 2043.' }] as never);
    appStore.setState({ triggerSearch, pendingReveal: null });
    post.mockResolvedValue(page([note]));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /art\. 2043/ }));
    expect(triggerSearch).not.toHaveBeenCalled();
    expect(appStore.getState().pendingReveal?.rowKey).toContain('codice-civile--2043');
    expect(screen.getByTestId('where').textContent).toBe('/');
  });

  it('shows a note on an act it cannot name, and does not offer to open it', async () => {
    post.mockResolvedValue(page([unknown]));
    mount();
    expect(await screen.findByText('art. 4 ordinanza sindacale')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ordinanza/ })).toBeNull();
  });

  it('tells apart no note at all, none with these words, and a reading that failed', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    post.mockResolvedValue(page([]));
    mount();
    expect(await screen.findByText('Non hai ancora note. Seleziona un passo e premi Nota.')).toBeInTheDocument();
    type('Rossi');
    expect(await screen.findByText(/Nessuna nota con queste parole/)).toBeInTheDocument();
    post.mockRejectedValue({ status: 500 });
    type('Rossi Mario');
    expect(await screen.findByRole('alert')).toHaveTextContent('Le tue note non si leggono in questo momento. Riprova');
    expect(screen.queryByText(/Nessuna nota/)).toBeNull();
    expect(JSON.stringify(log.mock.calls)).not.toContain('Rossi');
    post.mockResolvedValue(page([note]));
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('art. 2043 c.c.')).toBeInTheDocument();
    post.mockResolvedValue(page([]));
    type('altro');
    fireEvent.click(await screen.findByRole('button', { name: 'Mostra tutte' }));
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it('reads the next page after the first, and goes past pages the server stopped with nothing', async () => {
    post.mockResolvedValueOnce(page([], 'c1')).mockResolvedValueOnce(page([note], 'c2')).mockResolvedValueOnce(page([general]));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Mostra le note precedenti' }));
    expect(await screen.findByText('art. 2051 c.c.')).toBeInTheDocument();
    expect(screen.getByText('art. 2043 c.c.')).toBeInTheDocument();
    expect(post.mock.calls.map(([, body]) => body.cursor)).toEqual([undefined, 'c1', 'c2']);
    await act(async () => {});
    expect(screen.queryByRole('button', { name: 'Mostra le note precedenti' })).toBeNull();
  });
});
