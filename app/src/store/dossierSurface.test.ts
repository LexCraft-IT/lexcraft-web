import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/dossierService', () => ({
  dossierService: {
    getAll: vi.fn(async () => []),
    getById: vi.fn(async () => ({})),
    create: vi.fn(async (data: { name: string; kind?: string }) => ({ id: 'srv-1', name: data.name, kind: data.kind, items: [], created_at: '2026-12-13T00:00:00Z', updated_at: '2026-12-13T00:00:00Z' })),
    addItem: vi.fn(async () => ({ id: 'item-1' })),
    writesInFlight: vi.fn(() => 0),
  },
}));

// The rest of a user's data: read, never sent out to a network.
vi.mock('../services/bookmarkService', () => ({ bookmarkService: { getAll: vi.fn(async () => []) } }));
vi.mock('../services/environmentService', () => ({ environmentService: { getAll: vi.fn(async () => []) } }));
vi.mock('../services/quickNormService', () => ({ quickNormService: { getAll: vi.fn(async () => []) } }));
vi.mock('../services/customAliasService', () => ({ customAliasService: { getAll: vi.fn(async () => []) } }));

// The surface: the web (as every test's default), unless a test says the app.
const here = vi.hoisted(() => ({ inApp: false }));
vi.mock('../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => here.inApp, useDesktopAppAnswer: () => here.inApp, desktopAppAnswer: vi.fn(() => Promise.resolve<boolean | undefined>(here.inApp)), _resetInDesktopAppForTests: () => {} }));

import { appStore } from './useAppStore';
import { dossierService, type DossierApi } from '../services/dossierService';

const apiDossier = (id: string, kind?: 'lavoro' | 'studio'): DossierApi => ({
  id, name: id, kind, is_pinned: false, created_at: '2026-12-13T00:00:00Z', updated_at: '2026-12-13T00:00:00Z', items: [],
});

beforeEach(() => {
  vi.clearAllMocks();
  here.inApp = false;
  appStore.setState({ dossiers: [] });
});

describe('the store keeps the kinds of dossier its surface shows (G-775, G-776)', () => {
  it('reads on the web the dossiers di studio alone, in the app the practices alone', async () => {
    vi.mocked(dossierService.getAll).mockResolvedValue([apiDossier('w', 'lavoro'), apiDossier('s', 'studio'), apiDossier('none')]);
    await appStore.getState().fetchUserData();
    expect(appStore.getState().dossiers.map((d) => d.id)).toEqual(['s']);

    here.inApp = true;
    await appStore.getState().fetchUserData();
    expect(appStore.getState().dossiers.map((d) => d.id).sort()).toEqual(['none', 'w']);
  });

  it('keeps a practice out on the web when the list is read again', async () => {
    vi.mocked(dossierService.getAll).mockResolvedValue([apiDossier('w', 'lavoro'), apiDossier('s', 'studio')]);
    await appStore.getState().refreshDossiers();
    expect(appStore.getState().dossiers.map((d) => d.id)).toEqual(['s']);
  });

  it('never lets one practice in on the web through its own read, and takes it out if it was there', async () => {
    vi.mocked(dossierService.getById).mockResolvedValue(apiDossier('w', 'lavoro'));
    await appStore.getState().refreshDossier('w', { quiet: true });
    expect(appStore.getState().dossiers).toEqual([]);

    appStore.setState({ dossiers: [{ id: 'w', title: 'w', createdAt: '2026-12-13', items: [], kind: 'lavoro' }] });
    await appStore.getState().refreshDossier('w');
    expect(appStore.getState().dossiers).toEqual([]);
  });

  it('creates no practice on the web, whatever asks: a dossier di studio', async () => {
    await appStore.getState().createDossier('Senza tipo');
    await appStore.getState().createDossier('Chiesta di lavoro', undefined, 'lavoro');
    expect(vi.mocked(dossierService.create).mock.calls.map(([data]) => data.kind)).toEqual(['studio', 'studio']);
    expect(appStore.getState().dossiers.every((d) => d.kind === 'studio')).toBe(true);
  });

  it('creates a practice in the app, whatever asks', async () => {
    here.inApp = true;
    await appStore.getState().createDossier('Chiesta di studio', undefined, 'studio');
    expect(vi.mocked(dossierService.create).mock.calls[0][0].kind).toBe('lavoro');
  });

  it('reads the web when the surface could not be asked: a dossier di studio', async () => {
    const { desktopAppAnswer } = await import('../hooks/useInDesktopApp');
    vi.mocked(desktopAppAnswer).mockResolvedValueOnce(undefined);
    await appStore.getState().createDossier('Senza risposta', undefined, 'lavoro');
    expect(vi.mocked(dossierService.create).mock.calls[0][0].kind).toBe('studio');
  });

  it('imports on the web as a dossier di studio, a practice included', async () => {
    await appStore.getState().importDossier({ id: 'x', title: 'Importata', createdAt: '2026-12-13', items: [], kind: 'lavoro' });
    expect(vi.mocked(dossierService.create).mock.calls[0][0].kind).toBe('studio');
    expect(appStore.getState().dossiers[0].kind).toBe('studio');
  });
});
