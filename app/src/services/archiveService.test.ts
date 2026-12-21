import { describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('./api', () => ({ apiClient: api }));

import { ArchiveError, archiveService } from './archiveService';

describe('archiveService', () => {
  it('turns a refusal into the server’s words and its name', async () => {
    api.post.mockRejectedValueOnce({ status: 400, message: 'La password è troppo corta.', data: { detail: 'La password è troppo corta.', error: 'archive_password' } });
    const failure = await archiveService.exportAll('breve', false).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ArchiveError);
    expect(failure).toMatchObject({ message: 'La password è troppo corta.', code: 'archive_password' });
    expect(api.post).toHaveBeenCalledWith('/work/archive/export', { password: 'breve', savePassword: false }, { timeout: 0 });
  });

  it('says something even when the server says nothing', async () => {
    api.post.mockRejectedValueOnce(new Error());
    await expect(archiveService.previewImport({ useSaved: true })).rejects.toMatchObject({ code: null, message: expect.stringMatching(/riprovare/) });
  });
});
