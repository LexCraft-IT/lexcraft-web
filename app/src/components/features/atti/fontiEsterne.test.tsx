import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const files = vi.hoisted(() => ({ list: vi.fn(), upload: vi.fn(), download: vi.fn(), trash: vi.fn(), restore: vi.fn(), remove: vi.fn() }));
vi.mock('../../../services/praticaFilesService', async (original) => ({ ...(await original<object>()), praticaFilesService: files }));

import { PraticaFilesPanel } from './PraticaFilesPanel';
import { memoryStorage } from '../../../test/memoryStorage';

/** The panel as «Fonti» draws it (`ruolo="fonte"`) and as «Atti» does: the same files, told apart by their role. */
const BASE = { dossierId: 'd1', mime: 'application/pdf', peso: 1000, versione: 1, versioneDi: null, autore: 'utente', createdAt: '2026-11-10T10:00:00Z', updatedAt: '2026-11-10T10:00:00Z', deletedAt: null };
const ATTO = { ...BASE, id: 'f1', nome: 'Citazione.pdf', ruolo: 'atto', versioni: [] };
const FONTE = { ...BASE, id: 'f2', nome: 'Linee guida di settore.pdf', ruolo: 'fonte', versioni: [] };
const OLD = { ...BASE, id: 'f3', nome: 'Senza ruolo.pdf', versioni: [] };
const FONTE_TRASHED = { ...BASE, id: 'f4', nome: 'Vecchia fonte.pdf', ruolo: 'fonte', deletedAt: '2026-11-16T10:00:00Z' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('localStorage', memoryStorage());
  localStorage.setItem('visualex.atti.avviso-visto', '1');
  files.list.mockResolvedValue({ files: [ATTO, FONTE, OLD], cestino: [FONTE_TRASHED] });
  files.upload.mockResolvedValue(FONTE);
});
afterEach(() => vi.unstubAllGlobals());

describe('the panel by role', () => {
  it('«Fonti» lists only the sources, with their own words and trash', async () => {
    render(<PraticaFilesPanel dossierId="d1" headingClass="" ruolo="fonte" />);
    const list = await screen.findByRole('list', { name: 'Fonti esterne della pratica' });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([expect.stringContaining('Linee guida di settore.pdf')]);
    expect(screen.getByRole('heading', { name: 'Fonti esterne' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Carica una fonte' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Cestino delle fonti esterne' })).toHaveTextContent('Vecchia fonte.pdf');
  });

  it('«Atti» lists the acts, and a file the server gave no role is an act', async () => {
    const onCount = vi.fn();
    render(<PraticaFilesPanel dossierId="d1" headingClass="" onCount={onCount} />);
    const list = await screen.findByRole('list', { name: 'File della pratica' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByText('Citazione.pdf')).toBeInTheDocument();
    expect(within(list).getByText('Senza ruolo.pdf')).toBeInTheDocument();
    expect(within(list).queryByText('Linee guida di settore.pdf')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Cestino della pratica' })).toBeNull();
    await waitFor(() => expect(onCount).toHaveBeenCalledWith(2));
  });

  it('each panel reports its own count, and «Atti» the sources too, for the tab and the header', async () => {
    const onCount = vi.fn();
    const onOtherCount = vi.fn();
    render(<PraticaFilesPanel dossierId="d1" headingClass="" onCount={onCount} onOtherCount={onOtherCount} />);
    await waitFor(() => expect(onCount).toHaveBeenCalledWith(2));
    expect(onOtherCount).toHaveBeenCalledWith(1);
  });

  it('uploads a source with its role', async () => {
    const { unmount } = render(<PraticaFilesPanel dossierId="d1" headingClass="" ruolo="fonte" />);
    await screen.findByRole('list', { name: 'Fonti esterne della pratica' });
    const pick = () => {
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;
      fireEvent.change(input, { target: { files: [new File([new Uint8Array(10)], 'Prassi.pdf', { type: 'application/pdf' })] } });
    };
    pick();
    await waitFor(() => expect(files.upload).toHaveBeenCalledWith('d1', expect.any(File), undefined, 'fonte'));
    unmount();
  });
});
