import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../services/bookmarkService', () => ({ bookmarkService: { getAll: vi.fn() } }));
vi.mock('../../services/dossierService', () => ({ dossierService: { getAll: vi.fn() } }));
vi.mock('../../services/environmentService', () => ({ environmentService: { getAll: vi.fn() } }));
vi.mock('../../services/quickNormService', () => ({ quickNormService: { getAll: vi.fn() } }));
vi.mock('../../services/customAliasService', () => ({ customAliasService: { getAll: vi.fn() } }));

import { appStore } from '../useAppStore';
import { bookmarkService } from '../../services/bookmarkService';
import { dossierService } from '../../services/dossierService';
import { environmentService } from '../../services/environmentService';
import { quickNormService } from '../../services/quickNormService';
import { customAliasService } from '../../services/customAliasService';

// G-677: in the desktop app the old environments (`/api/environments`) are an online section. The store reads them
// with the rest of the user's data, and an empty list is the whole answer: nothing is said, logged or shown for it.
describe('fetchUserData, with the environments an online section', () => {
  let logged: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.mocked(bookmarkService.getAll).mockResolvedValue([]);
    vi.mocked(dossierService.getAll).mockResolvedValue([]);
    vi.mocked(quickNormService.getAll).mockResolvedValue([]);
    vi.mocked(customAliasService.getAll).mockResolvedValue([]);
    logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    logged.mockRestore();
  });

  it('leaves the list empty, with no error in the console and none on the page', async () => {
    vi.mocked(environmentService.getAll).mockRejectedValue({ status: 503, message: 'Sezione online: …', data: { code: 'online_section' } });
    await appStore.getState().fetchUserData();
    expect(appStore.getState().environments).toEqual([]);
    expect(appStore.getState().dataError).toBeNull();
    expect(appStore.getState().isDataLoaded).toBe(true);
    expect(logged).not.toHaveBeenCalled();
  });

  it('a failure that is not an online section (a 500) is still logged', async () => {
    vi.mocked(environmentService.getAll).mockRejectedValue({ status: 500, message: 'boom' });
    await appStore.getState().fetchUserData();
    expect(logged).toHaveBeenCalledWith('fetchUserData: environments failed:', expect.objectContaining({ status: 500 }));
  });
});
