import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const surface = vi.hoisted(() => ({ inApp: true as boolean | undefined }));
vi.mock('../../hooks/useInDesktopApp', () => ({ useInDesktopApp: () => surface.inApp === true, useDesktopAppAnswer: () => surface.inApp, _resetInDesktopAppForTests: () => {} }));
const local = vi.hoisted(() => ({ getOnlineState: vi.fn(), getLocalChoices: vi.fn(), getLocalSourcesSpace: vi.fn(), setSourcesMode: vi.fn(), clearLocalSources: vi.fn() }));
vi.mock('../../services/localOnline', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../services/localOnline')>()), ...local }));

import { ONLINE_SOURCES_TILE_KEY, OnlineSourcesTile } from './OnlineSourcesTile';
import { memoryStorage } from '../../test/memoryStorage';

const settle = () => act(async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); });

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  surface.inApp = true;
  local.getOnlineState.mockReset().mockResolvedValue({ available: true, signedIn: true, glosse: true });
  local.getLocalChoices.mockReset().mockResolvedValue({ sources: 'local', glosse: 'on' });
  local.getLocalSourcesSpace.mockReset().mockResolvedValue(597 * 1024 * 1024);
  local.setSourcesMode.mockReset().mockResolvedValue(undefined);
  local.clearLocalSources.mockReset().mockResolvedValue(undefined);
});

afterEach(() => vi.unstubAllGlobals());

// T201 (Luca's report, the owner 17/12): once connected, the sources may be read online and the local ones' data freed.
describe('OnlineSourcesTile', () => {
  it('connected with the sources on the computer: proposes LexCraft online, then the space of the local sources\' data', async () => {
    render(<OnlineSourcesTile />);
    await settle();
    expect(screen.getByText(/Ora puoi leggere le fonti con LexCraft online/)).toHaveTextContent('Le tue pratiche restano su questo computer.');
    local.getLocalChoices.mockResolvedValue({ sources: 'online', glosse: 'on' });
    fireEvent.click(screen.getByRole('button', { name: 'Usa LexCraft online' }));
    await settle();
    expect(local.setSourcesMode).toHaveBeenCalledWith('online');
    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi i dati delle fonti locali e recupera 597 MB' }));
    await settle();
    expect(local.clearLocalSources).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Rimozione avviata');
  });

  it('says it when the app did not keep the choice', async () => {
    render(<OnlineSourcesTile />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Usa LexCraft online' }));
    await settle();
    expect(screen.getByRole('alert')).toHaveTextContent('Non è riuscito');
  });

  it('with the sources already online and no local data: draws nothing', async () => {
    local.getLocalChoices.mockResolvedValue({ sources: 'online', glosse: 'on' });
    local.getLocalSourcesSpace.mockResolvedValue(0);
    const { container } = render(<OnlineSourcesTile />);
    await settle();
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ['not connected', { available: true, signedIn: false, glosse: false }],
    ['a build without an online origin', { available: false, signedIn: false, glosse: false }],
    ['the web online', null],
  ])('draws nothing when %s', async (_name, state) => {
    local.getOnlineState.mockResolvedValue(state);
    const { container } = render(<OnlineSourcesTile />);
    await settle();
    expect(container).toBeEmptyDOMElement();
  });

  it('«Non ora» puts it away on this computer', async () => {
    const { container } = render(<OnlineSourcesTile />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Non ora' }));
    expect(container).toBeEmptyDOMElement();
    expect(localStorage.getItem(ONLINE_SOURCES_TILE_KEY)).toBe('1');
  });

  it('is never drawn on the web', async () => {
    surface.inApp = false;
    const { container } = render(<OnlineSourcesTile />);
    await settle();
    expect(container).toBeEmptyDOMElement();
    expect(local.getOnlineState).not.toHaveBeenCalled();
  });
});
