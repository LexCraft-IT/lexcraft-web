import { describe, it, expect, vi, beforeEach } from 'vitest';

const legal = vi.hoisted(() => ({ legalFetch: vi.fn() }));
vi.mock('./legalFetch', () => legal);

import { praticaFilesService } from './praticaFilesService';

const answer = () => new Response(JSON.stringify({ file: { id: 'f1' } }), { status: 201 });
const sentForm = () => (legal.legalFetch.mock.calls[0][1] as RequestInit).body as FormData;

beforeEach(() => {
  vi.clearAllMocks();
  legal.legalFetch.mockImplementation(async () => answer());
});

describe('praticaFilesService.upload and the file\'s role', () => {
  const file = new File([new Uint8Array(4)], 'Linee guida.pdf', { type: 'application/pdf' });

  it('sends no role for an act: the form is what it always was', async () => {
    await praticaFilesService.upload('d1', file);
    expect([...sentForm().keys()]).toEqual(['file']);
  });

  it('sends «fonte» next to the file for a source', async () => {
    await praticaFilesService.upload('d1', file, undefined, 'fonte');
    expect(sentForm().get('ruolo')).toBe('fonte');
    expect(sentForm().get('file')).toBeInstanceOf(File);
  });

  it('sends no role for a version: it keeps its original\'s', async () => {
    await praticaFilesService.upload('d1', file, 'f0', 'fonte');
    expect([...sentForm().keys()]).toEqual(['file']);
    expect(legal.legalFetch.mock.calls[0][0]).toContain('/files/f0/versions');
  });
});
