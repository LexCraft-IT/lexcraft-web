import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WorkDocument, WorkDocumentDetail, WorkDocumentsSummary } from '../../../../types/workDocuments';
import { fakeWorkApi, type FakeWorkRoutes } from '../__fixtures__/fakeWorkApi';
import { folderText, imageType } from './documentiText';
import { WorkDocumentiSection } from './index';

const saveBlob = vi.hoisted(() => vi.fn());
vi.mock('../../../../utils/saveBlob', () => ({ saveBlob }));

const memoria: WorkDocument = {
  id: 'd-1', version: 3, practice: { code: 'P-001' }, proceeding: { code: 'P-001/1' }, event: null, name: 'memoria.docx', folder: 'Atti/Memorie',
  type: 'word', date: '2026-12-01', currentVersion: 2, size: 25_000, hasFile: true, preview: 'docx', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T10:00:00.000Z',
};
const perizia: WorkDocument = { ...memoria, id: 'd-2', version: 1, proceeding: null, name: 'perizia.pdf', folder: '', type: 'pdf', preview: 'pdf', currentVersion: 1 };
const foto: WorkDocument = { ...perizia, id: 'd-3', name: 'foto.png', type: 'image', preview: 'image' };
const detail: WorkDocumentDetail = {
  ...memoria,
  versions: [
    { number: 2, fileName: 'memoria-v2.docx', size: 25_000, addedBy: { id: 'm-1', name: 'Titolare' }, note: 'Corretti i fatti', createdAt: '2026-12-02T10:00:00.000Z' },
    { number: 1, fileName: 'memoria.docx', size: 20_000, addedBy: null, note: null, createdAt: '2026-12-01T10:00:00.000Z' },
  ],
};
const summary: WorkDocumentsSummary = {
  practice: { code: 'P-001' }, count: 2, bytes: 70_000, byType: [], folders: [{ folder: '', count: 1 }, { folder: 'Atti/Memorie', count: 1 }],
};

let api: ReturnType<typeof fakeWorkApi> | null = null;
/** The files' requests, which go through `fetch`. */
const files = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
beforeEach(() => {
  files.mockReset();
  saveBlob.mockReset();
  vi.stubGlobal('fetch', files);
});
afterEach(() => {
  api?.restore();
  vi.unstubAllGlobals();
});

const show = (extra: FakeWorkRoutes = {}) => {
  api = fakeWorkApi({
    'GET /work/documents': { data: { documents: [memoria, perizia], nextCursor: null } },
    'GET /work/practices/P-001/documents/summary': { data: summary },
    'GET /work/proceedings': { data: { proceedings: [{ code: 'P-001/1' }, { code: 'P-001/2' }] } },
    'GET /work/documents/d-1': { data: detail },
    ...extra,
  });
  render(<WorkDocumentiSection practice="P-001" />);
};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const sentOf = (method: string) => api!.sent.filter((c) => c.method === method);

describe('documentiText', () => {
  it('names a folder by its path and reads an image from its bytes, never from a name', () => {
    expect(folderText('')).toBe('Da smistare');
    expect(folderText('Atti/Memorie')).toBe('Atti › Memorie');
    expect(imageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe('image/png');
    expect(imageType(new TextEncoder().encode('<svg onload="x">'))).toBeNull();
  });
});

describe('Documenti', () => {
  it('lists the practice’s documents with their folder, version and proceeding', async () => {
    show();
    const list = await screen.findByRole('list', { name: 'Documenti della pratica' });
    expect(within(list).getByText(/Atti › Memorie · Testo · 25 KB · versione 2 · procedimento P-001\/1/)).toBeInTheDocument();
    expect(within(list).getByText(/Da smistare · PDF/)).toBeInTheDocument();
    expect(await screen.findByText('2 documenti · 70 KB con tutte le versioni')).toBeInTheDocument();
    // A PDF has no preview here yet.
    expect(screen.getByRole('button', { name: 'Anteprima memoria.docx' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Anteprima perizia.pdf' })).not.toBeInTheDocument();
  });

  it('says when there are none, and when they cannot be read', async () => {
    show({ 'GET /work/documents': { data: { documents: [], nextCursor: null } } });
    expect(await screen.findByText('Nessun documento: carica il primo.')).toBeInTheDocument();
    api!.restore();
    show({ 'GET /work/documents': { status: 500, data: { detail: 'x' } } });
    expect(await screen.findByText(/Non riesco a leggere i documenti/)).toBeInTheDocument();
  });

  it('loads several files one by one into the folder shown, and says which were refused', async () => {
    show();
    const user = userEvent.setup();
    await screen.findByRole('option', { name: 'Atti › Memorie (1)' });
    await user.selectOptions(screen.getByLabelText('Cartella'), 'Atti › Memorie (1)');
    await waitFor(() => expect(sentOf('get').some((c) => c.params?.folder === 'Atti/Memorie')).toBe(true));
    files.mockResolvedValueOnce(json(201, detail)).mockResolvedValueOnce(json(503, { detail: 'L’archivio non è disponibile.', error: 'document_store_unavailable' }));
    await user.upload(screen.getByTestId('documents-files'), [new File(['uno'], 'uno.pdf'), new File([], 'vuoto.pdf'), new File(['tre'], 'tre.pdf')]);
    expect(await screen.findByText('Caricato: 1 documento in «Atti › Memorie».')).toBeInTheDocument();
    expect(screen.getByText('vuoto.pdf: Il file è vuoto.')).toBeInTheDocument();
    expect(screen.getByText(/^tre\.pdf: /)).toBeInTheDocument();
    expect(files).toHaveBeenCalledTimes(2);
    const form = files.mock.calls[0][1]?.body as FormData;
    expect([form.get('practice'), form.get('folder'), (form.get('file') as File).name]).toEqual(['P-001', 'Atti/Memorie', 'uno.pdf']);
  });

  it('takes files dropped on it', async () => {
    show();
    await screen.findByRole('list', { name: 'Documenti della pratica' });
    files.mockResolvedValueOnce(json(201, detail));
    fireEvent.drop(screen.getByTestId('documents-drop'), { dataTransfer: { files: [new File(['uno'], 'uno.pdf')] } });
    expect(await screen.findByText('Caricato: 1 documento in «Da smistare».')).toBeInTheDocument();
  });

  it('moves and renames with what changed only, and shows a refusal in the server’s words', async () => {
    let refused = true;
    show({ 'PATCH /work/documents/d-1': () => {
      if (!refused) return { data: detail };
      refused = false;
      return { status: 409, data: { detail: 'La scheda è stata modificata altrove.', error: 'version_conflict' } };
    } });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Sposta o rinomina memoria.docx' }));
    const form = screen.getByRole('form', { name: 'Sposta o rinomina memoria.docx' });
    await user.clear(within(form).getByLabelText('Cartella'));
    await user.type(within(form).getByLabelText('Cartella'), 'Prove');
    await user.click(within(form).getByRole('button', { name: 'Salva' }));
    expect(await within(form).findByText('La scheda è stata modificata altrove.')).toBeInTheDocument();
    expect(JSON.parse(sentOf('patch')[0].data)).toEqual({ folder: 'Prove', version: 3 });
    await user.click(within(form).getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(screen.queryByRole('form')).not.toBeInTheDocument());
  });

  it('takes the link to a hearing away with the proceeding it belonged to', async () => {
    show({
      'GET /work/documents': { data: { documents: [{ ...memoria, event: { code: 'P-001/1-003' } }], nextCursor: null } },
      'PATCH /work/documents/d-1': { data: detail },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Sposta o rinomina memoria.docx' }));
    expect(screen.getByText(/legato all’evento P-001\/1-003/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('option', { name: 'P-001/2' })).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Procedimento'), 'P-001/2');
    await user.click(screen.getByRole('button', { name: 'Salva' }));
    await waitFor(() => expect(sentOf('patch')).toHaveLength(1));
    expect(JSON.parse(sentOf('patch')[0].data)).toEqual({ proceeding: 'P-001/2', event: null, version: 3 });
  });

  it('shows the versions, downloads an old one under its own name and takes a new one', async () => {
    show();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Versioni memoria.docx' }));
    expect(await screen.findByText(/Versione 2 \(attuale\) · memoria-v2\.docx/)).toBeInTheDocument();
    expect(screen.getByText('Corretti i fatti')).toBeInTheDocument();
    files.mockResolvedValueOnce(new Response('vecchia'));
    await user.click(screen.getByRole('button', { name: 'Scarica la versione 1' }));
    await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.anything(), 'memoria.docx'));
    expect(files.mock.calls[0][0]).toMatch(/\/work\/documents\/d-1\/content\?number=1$/);

    files.mockResolvedValueOnce(json(201, detail));
    await user.type(screen.getByLabelText('Che cosa cambia (facoltativo)'), 'Firma');
    await user.upload(screen.getByTestId('version-file'), new File(['tre'], 'memoria-v3.docx'));
    await waitFor(() => expect(files).toHaveBeenCalledTimes(2));
    const form = files.mock.calls[1][1]?.body as FormData;
    expect([form.get('version'), form.get('note'), form.get('rename')]).toEqual(['3', 'Firma', 'false']);
  });

  it('draws a Word file in a frame that runs nothing and fetches nothing', async () => {
    show({ 'GET /work/documents/d-1/preview': { data: { html: '<p>Testo della memoria</p>' } } });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Anteprima memoria.docx' }));
    const frame = await screen.findByTitle('Testo di memoria.docx');
    expect(frame).toHaveAttribute('sandbox', '');
    expect(frame.getAttribute('srcdoc')).toContain("default-src 'none'");
    expect(frame.getAttribute('srcdoc')).toContain('<p>Testo della memoria</p>');
  });

  it('draws an image from its bytes, and refuses one that is not an image', async () => {
    const create = vi.fn(() => 'blob:foto');
    const revoke = vi.fn();
    const saved = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    try {
      show({ 'GET /work/documents': { data: { documents: [foto], nextCursor: null } } });
      const user = userEvent.setup();
      files.mockResolvedValueOnce(new Response(new TextEncoder().encode('<script>1</script>')));
      await user.click(await screen.findByRole('button', { name: 'Anteprima foto.png' }));
      expect(await screen.findByText(/non si può disegnare/)).toBeInTheDocument();
      expect(create).not.toHaveBeenCalled();
      files.mockResolvedValueOnce(new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])));
      await user.click(screen.getByRole('button', { name: 'Riprova' }));
      expect(await screen.findByRole('img', { name: 'foto.png' })).toHaveAttribute('src', 'blob:foto');
      await user.click(screen.getByRole('button', { name: 'Chiudi l’anteprima' }));
      await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:foto'));
    } finally {
      Object.assign(URL, { createObjectURL: saved.create, revokeObjectURL: saved.revoke });
    }
  });

  it('trashes a document; from the trash it comes back, or goes for good after a question', async () => {
    show({
      'GET /work/documents': (c) => ({ data: { documents: c.params?.trashed === 'true' ? [{ ...perizia, version: 2 }] : [perizia], nextCursor: null } }),
      'DELETE /work/documents/d-2': { data: { id: 'd-2', version: 2 } },
      'POST /work/documents/d-2/restore': { data: detail },
      'DELETE /work/documents/d-2/permanent': { status: 204 },
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Metti nel cestino perizia.pdf' }));
    await waitFor(() => expect(api!.work()).toContain('DELETE /work/documents/d-2'));
    await user.click(screen.getByRole('button', { name: 'Mostra il cestino' }));
    await user.click(await screen.findByRole('button', { name: 'Ripristina perizia.pdf' }));
    await waitFor(() => expect(api!.work()).toContain('POST /work/documents/d-2/restore'));
    await user.click(await screen.findByRole('button', { name: 'Elimina per sempre perizia.pdf' }));
    expect(api!.work()).not.toContain('DELETE /work/documents/d-2/permanent');
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Elimina per sempre' }));
    await waitFor(() => expect(api!.work()).toContain('DELETE /work/documents/d-2/permanent'));
    expect(sentOf('delete').at(-1)?.params).toEqual({ version: 2 });
  });

  it('says when a document’s file is missing from the archive, and offers nothing that would open it', async () => {
    show({ 'GET /work/documents': { data: { documents: [{ ...memoria, hasFile: false }], nextCursor: null } } });
    expect(await screen.findByText(/non è nell’archivio di questo computer/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scarica memoria.docx' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Anteprima/ })).not.toBeInTheDocument();
  });
});
