import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Surface } from '../../../config/surfaces';

const place: { surface: Surface | undefined } = { surface: 'web' };
vi.mock('../../../hooks/useSurface', () => ({ useSurface: () => place.surface }));

import { DownloadAppTile } from './DownloadApp';
import { APP_DOWNLOAD } from './appDownload';

const draw = () => render(<MemoryRouter><DownloadAppTile /></MemoryRouter>);

describe('DownloadAppTile (T198)', () => {
  beforeEach(() => { place.surface = 'web'; });

  it('offers the two installers on the web, by the names without a version, with the first opening and the notice', () => {
    draw();
    expect(screen.getByRole('heading', { name: 'Scarica l’app' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Scarica per Mac' })).toHaveAttribute('href', APP_DOWNLOAD.mac);
    expect(screen.getByRole('link', { name: 'Scarica per Windows' })).toHaveAttribute('href', APP_DOWNLOAD.windows);
    expect(APP_DOWNLOAD.mac).toBe('https://github.com/LexCraft-IT/lexcraft-app/releases/latest/download/LexCraft_aarch64.dmg');
    expect(APP_DOWNLOAD.windows).toBe('https://github.com/LexCraft-IT/lexcraft-app/releases/latest/download/LexCraft_x64-setup.exe');
    expect(screen.getByRole('link', { name: 'La prima apertura' })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByRole('link', { name: 'Informativa privacy' })).toHaveAttribute('href', '/privacy');
  });

  it('is drawn on a page read without an account, where the surface stays unknown, but never in the app', () => {
    place.surface = undefined;
    const first = render(<MemoryRouter><DownloadAppTile unknownIsWeb /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Scarica per Mac' })).toBeInTheDocument();
    first.unmount();
    place.surface = 'app';
    const { container } = render(<MemoryRouter><DownloadAppTile unknownIsWeb /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });

  it('is not drawn in the desktop app, nor before the surface is known', () => {
    for (const surface of ['app', undefined] as const) {
      place.surface = surface;
      const { container, unmount } = draw();
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });
});
