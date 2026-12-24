import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('../../../services/api', () => ({ apiClient: { post } }));

import { AppUpdates } from './AppUpdates';

const APP = { app: '0.5.2', built: '2026-12-23', core: '1.91.0', updates: true };
const button = () => screen.getByRole('button', { name: 'Cerca aggiornamenti' });

beforeEach(() => { post.mockReset().mockResolvedValue({}); });

describe('«Cerca aggiornamenti»', () => {
  it('stands beside the version installed and asks the app, which answers in its own window', async () => {
    render(<AppUpdates app={APP} />);
    expect(screen.getByText('Versione installata: 0.5.2')).toBeInTheDocument();
    fireEvent.click(button());
    expect(await screen.findByText(/LexCraft risponde in una finestra/)).toBeInTheDocument();
    // The second click of a double one asks nothing; then the button is back.
    fireEvent.click(button());
    expect(post.mock.calls).toEqual([['/local/updates/check']]);
    await waitFor(() => expect(button()).toBeEnabled(), { timeout: 4000 });
  });

  it('asked again too soon, it asks once more by itself: the click gets its answer', async () => {
    post.mockRejectedValueOnce({ status: 429 });
    render(<AppUpdates app={APP} />);
    fireEvent.click(button());
    expect(await screen.findByText(/LexCraft risponde in una finestra/, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('says when the request did not reach the app, and can be pressed again', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    post.mockRejectedValue({ status: 500 });
    render(<AppUpdates app={APP} />);
    fireEvent.click(button());
    expect(await screen.findByText('La richiesta non è arrivata all’app. Riprova.')).toBeInTheDocument();
    expect(button()).toBeEnabled();
    log.mockRestore();
  });

  it('is not there on the web, in an older app, nor in a build that does not update itself', () => {
    for (const app of [undefined, { app: '0.5.1', built: null, core: null }, { ...APP, updates: false }]) {
      const { container, unmount } = render(<AppUpdates app={app} />);
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });
});
