import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../hooks/useTour', () => ({ useTour: () => ({ tryStartTour: vi.fn(), startTour: vi.fn(), hasSeenTour: () => true }) }));
vi.mock('../../../services/authService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/authService')>()), isAuthenticated: () => true,
}));
const searchOwnNotes = vi.hoisted(() => vi.fn());
vi.mock('../../../services/ownNotesService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/ownNotesService')>()), searchOwnNotes,
}));

import type { OwnNote } from '../../../services/ownNotesService';
import { appStore } from '../../../store/useAppStore';
import { CommandPalette } from './CommandPalette';

const note = (id: string, article: string): OwnNote => ({
  kind: 'note', id, normaKey: `codice-civile--${article}::art::${article}`, createdAt: '2026-12-25T09:00:00.000Z', color: null,
  text: { text: 'Nesso di causalità', ranges: [[0, 18]], cutStart: false, cutEnd: false }, passage: null,
});
const onOpenNote = vi.fn();
const onOpenNotes = vi.fn();
const onSearch = vi.fn();
const openTopicSearch = vi.fn();
const mount = () => render(<CommandPalette isOpen onClose={vi.fn()} onSearch={onSearch} onOpenHistory={vi.fn()} onOpenNote={onOpenNote} onOpenNotes={onOpenNotes} />);
const box = () => screen.getByRole('combobox');
const type = (words: string) => fireEvent.change(box(), { target: { value: words } });
const chosen = () => document.querySelector('[cmdk-item][data-selected="true"]')?.textContent ?? '';

beforeEach(() => {
  vi.clearAllMocks();
  searchOwnNotes.mockResolvedValue({ items: [note('n1', '2043'), note('n2', '2051')], next: null });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ presets: {}, known_acts: [] }) })));
  appStore.setState({ quickNorms: [], customAliases: [], openTopicSearch });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('⌘K — «Le tue note» (G-877)', () => {
  it('asks for three once the words stand still, and shows them under today\'s result, which stays the chosen one', async () => {
    mount();
    type('nesso'); type('nesso di causalità');
    expect(await screen.findByText('art. 2043 c.c.')).toBeInTheDocument();
    expect(searchOwnNotes).toHaveBeenCalledExactlyOnceWith({ words: 'nesso di causalità', limit: 3, signal: expect.any(AbortSignal) });
    expect(screen.getByText('sono solo tue')).toBeInTheDocument();
    const rows = screen.getAllByRole('option').map((o) => o.textContent ?? '');
    expect(rows[0]).toContain('«nesso di causalità»');
    expect(rows.findIndex((r) => r.includes('art. 2043'))).toBeGreaterThan(0);
    expect(chosen()).toContain('«nesso di causalità»');
  });

  it('leaves Enter as it was: the topic, with the notes on screen', async () => {
    mount();
    type('nesso di causalità');
    await screen.findByText('art. 2043 c.c.');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(openTopicSearch).toHaveBeenCalledWith({ tema: 'nesso di causalità' }, 'Tema: nesso di causalità');
    expect(onOpenNote).not.toHaveBeenCalled();
  });

  it('never opens a note at Enter when nothing else is there and none was chosen', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Sentenza' }));
    type('nesso di causalità');
    await screen.findByText('art. 2043 c.c.');
    expect(chosen()).toBe('');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onOpenNote).not.toHaveBeenCalled();
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onOpenNote).toHaveBeenCalledTimes(1);
  });

  it('leaves Enter as it was after the pointer went over a note, on a norm and on a topic', async () => {
    mount();
    type('art. 2043 c.c.');
    fireEvent.pointerMove(await screen.findByText('art. 2051 c.c.'));
    fireEvent.pointerMove(screen.getByText(/Le decisioni che citano/));
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onSearch).toHaveBeenCalledWith(expect.objectContaining({ act_type: 'codice civile', article: '2043' }));
    type('nesso di causalità');
    fireEvent.pointerMove(await screen.findByText('art. 2051 c.c.'));
    expect(chosen()).toContain('«nesso di causalità»');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(openTopicSearch).toHaveBeenCalledTimes(1);
    expect(onOpenNote).not.toHaveBeenCalled();
  });

  it('keeps the row chosen with End before the notes came', async () => {
    mount();
    type('codice');
    fireEvent.keyDown(box(), { key: 'End' });
    const before = chosen();
    expect(before).not.toBe('');
    await screen.findByText('art. 2043 c.c.');
    expect(chosen()).toBe(before);
  });

  it('goes through the notes with Ctrl+N as with the arrow', async () => {
    mount();
    type('nesso di causalità');
    await screen.findByText('art. 2043 c.c.');
    fireEvent.keyDown(box(), { key: 'n', ctrlKey: true });
    expect(chosen()).toContain('art. 2043');
    fireEvent.keyDown(box(), { key: 'n', ctrlKey: true });
    expect(chosen()).toContain('art. 2051');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(onOpenNote).toHaveBeenCalledWith(expect.objectContaining({ id: 'n2' }));
  });

  it('opens a note at a press, and the whole list from its last row', async () => {
    mount();
    type('nesso di causalità');
    fireEvent.click(await screen.findByText('art. 2051 c.c.'));
    expect(onOpenNote).toHaveBeenCalledWith(expect.objectContaining({ id: 'n2' }));
    fireEvent.click(screen.getByText('Tutte le tue note ed evidenziazioni'));
    expect(onOpenNotes).toHaveBeenCalledTimes(1);
  });

  it('offers the list with the box empty, and asks nothing', async () => {
    mount();
    fireEvent.click(screen.getByText('Tutte le tue note ed evidenziazioni'));
    expect(onOpenNotes).toHaveBeenCalledTimes(1);
    expect(searchOwnNotes).not.toHaveBeenCalled();
  });

  it('shows no group when no note holds the words, and says so when they cannot be read', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    searchOwnNotes.mockResolvedValue({ items: [], next: null });
    mount();
    type('nesso di causalità');
    await waitFor(() => expect(searchOwnNotes).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByText('sono solo tue')).toBeNull();
    searchOwnNotes.mockRejectedValue({ status: 503 });
    type('Rossi e il danno');
    expect(await screen.findByText(/Le tue note non si leggono in questo momento/)).toBeInTheDocument();
    expect(JSON.stringify(log.mock.calls)).not.toContain('Rossi');
    searchOwnNotes.mockResolvedValue({ items: [note('n1', '2043')], next: null });
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('art. 2043 c.c.')).toBeInTheDocument();
  });
});
