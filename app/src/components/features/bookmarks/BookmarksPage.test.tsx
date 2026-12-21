import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { apiClient } from '../../../services/api';
import { appStore } from '../../../store/useAppStore';
import { BookmarksPage } from './BookmarksPage';

const FOLDERS = [
  { id: 'f1', name: 'Contratti', parentId: null },
  { id: 'f2', name: 'Locazione', parentId: 'f1' },
  { id: 'f3', name: 'Penale', parentId: null },
];
const bookmark = (id: string, article: string, folderId: string | null) => ({
  id, normaKey: `codice-civile--${article}`, folderId, tags: [], userId: 'u', createdAt: '2026-12-11T10:00:00Z',
  normaData: { tipo_atto: 'codice civile', data: '1942-03-16', numero_atto: '262', numero_articolo: article },
});

let folders: typeof FOLDERS;
let bookmarks: ReturnType<typeof bookmark>[];
const get = vi.spyOn(apiClient, 'get');
const post = vi.spyOn(apiClient, 'post');
const patch = vi.spyOn(apiClient, 'patch');
const put = vi.spyOn(apiClient, 'put');
const del = vi.spyOn(apiClient, 'delete');

beforeEach(() => {
  vi.clearAllMocks();
  folders = FOLDERS;
  bookmarks = [bookmark('b1', '2043', null), bookmark('b2', '1571', 'f2')];
  appStore.setState({ bookmarks: [], triggerSearch: vi.fn() });
  get.mockImplementation(async (url: string) => ({ data: url === '/folders' ? folders : bookmarks }));
  for (const call of [post, patch, put, del]) call.mockResolvedValue({ data: {} });
});

function open() {
  render(
    <MemoryRouter initialEntries={['/segnalibri']}>
      <Routes>
        <Route path="/segnalibri" element={<BookmarksPage />} />
        <Route path="/" element={<p>lettore</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
const section = (name: string) => screen.getByRole('region', { name });
async function menuOf(name: string, entry: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Altre azioni su${name}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: entry }));
}

describe('«Segnalibri»', () => {
  it('shows each bookmark in its folder, and opens its article', async () => {
    open();
    await screen.findByText('art. 2043 c.c.');
    expect(within(section('Senza cartella')).getByText('art. 2043 c.c.')).toBeInTheDocument();
    expect(within(section('Contratti / Locazione')).getByText('art. 1571 c.c.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('art. 1571 c.c.'));
    expect(screen.getByText('lettore')).toBeInTheDocument();
    expect(appStore.getState().triggerSearch).toHaveBeenCalledWith(expect.objectContaining({ act_type: 'codice civile', article: '1571', version: 'vigente' }));
  });

  it('says how to begin when there is nothing, and offers to try again when it cannot read', async () => {
    folders = []; bookmarks = [];
    get.mockRejectedValueOnce(new Error('down'));
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Non riesco a leggere i segnalibri.');
    fireEvent.click(screen.getByRole('button', { name: 'Riprova' }));
    expect(await screen.findByText('Nessun segnalibro')).toBeInTheDocument();
  });

  it('creates and renames a folder', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Nuova cartella' }));
    fireEvent.change(screen.getByLabelText('Nome della cartella'), { target: { value: '  Lavoro ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/folders', { name: 'Lavoro', parent_id: null }));
    await waitFor(() => expect(screen.queryByLabelText('Nome della cartella')).not.toBeInTheDocument());
    await menuOf('lla cartella Penale', 'Rinomina…');
    fireEvent.change(screen.getByLabelText('Nome della cartella'), { target: { value: 'Reati' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/folders/f3', { name: 'Reati' }));
  });

  it('moves a bookmark, and never offers a folder its own inside', async () => {
    open();
    await menuOf(' art. 2043 c.c.', 'Sposta in Penale');
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/bookmarks/b1/move', { folderId: 'f3' }));
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni sulla cartella Contratti' }));
    expect(screen.getByRole('menuitem', { name: 'Sposta in Penale' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Sposta in Contratti/ })).not.toBeInTheDocument();
  });

  it('deletes a bookmark only once confirmed, and says the notes stay', async () => {
    open();
    await menuOf(' art. 2043 c.c.', 'Elimina');
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('le note e le evidenziazioni sull’articolo restano');
    expect(del).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Elimina' }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/bookmarks/b1'));
  });

  it('names the subfolders that go with a folder, and the bookmarks that stay', async () => {
    open();
    await menuOf('lla cartella Contratti', 'Elimina');
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('Sparisce anche la sottocartella «Locazione». Il segnalibro che contengono resta, senza cartella.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Elimina' }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/folders/f1'));
  });

  it('keeps everything on screen when the server refuses', async () => {
    del.mockRejectedValue(new Error('down'));
    open();
    await menuOf(' art. 2043 c.c.', 'Elimina');
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Elimina' }));
    expect(await screen.findByText('Non riesco a eliminare il segnalibro. Riprova.')).toBeInTheDocument();
    expect(screen.getByText('art. 2043 c.c.')).toBeInTheDocument();
  });
});

describe('a bookmark saved from the reader', () => {
  const norma = { tipo_atto: 'codice civile', data: '1942-03-16', numero_articolo: '2043', versione: 'vigente', data_versione: '2005-01-01' };

  it('is sent in the fields the server takes, without the version read', async () => {
    post.mockResolvedValue({ data: bookmark('b9', '2043', null) });
    expect(await appStore.getState().addBookmark(norma)).toBe(true);
    expect(post).toHaveBeenCalledWith('/bookmarks', {
      normaKey: 'codice-civile--1942-03-16--2043',
      normaData: { tipo_atto: 'codice civile', data: '1942-03-16', numero_articolo: '2043' },
      tags: [],
    });
    expect(appStore.getState().bookmarks.map((b) => b.id)).toEqual(['b9']);
  });

  it('is not shown as saved when the server refuses it', async () => {
    post.mockRejectedValue(new Error('down'));
    expect(await appStore.getState().addBookmark(norma)).toBe(false);
    expect(appStore.getState().bookmarks).toEqual([]);
  });
});
