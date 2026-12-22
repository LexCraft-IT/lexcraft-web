import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommunityPublishSection } from './CommunityPublishSection';

const app = vi.hoisted(() => ({ offered: true }));
vi.mock('../../../hooks/useAppPublishing', () => ({ useAppPublishing: () => app.offered }));
const api = vi.hoisted(() => ({ getPublishState: vi.fn(), withdrawPublish: vi.fn(), ensurePublishing: vi.fn() }));
vi.mock('../../../services/communityPublish', () => api);

beforeEach(() => {
  vi.clearAllMocks();
  app.offered = true;
  api.getPublishState.mockResolvedValue({ state: 'ready', permission: true });
});

describe('CommunityPublishSection (G-850, core spec §3.4)', () => {
  it('takes the permission away, and says when the site does not know yet', async () => {
    api.withdrawPublish.mockResolvedValue({ confirmed: false });
    render(<CommunityPublishSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Togli il permesso' }));
    expect(await screen.findByText(/LexCraft online lo saprà appena torna la rete/)).toBeInTheDocument();
    expect(screen.getByText(/: non attivo/)).toBeInTheDocument();
  });

  it('with the glosse turned off, the permission that is there can still be taken away', async () => {
    api.getPublishState.mockResolvedValue({ state: 'glosse_off', permission: true });
    render(<CommunityPublishSection />);
    expect(await screen.findByText(/: attivo/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Togli il permesso' })).toBeInTheDocument();
  });

  it('gives it through the web\'s page only', async () => {
    api.getPublishState.mockResolvedValue({ state: 'community_write_required', permission: false });
    api.ensurePublishing.mockResolvedValue({ name: 'x', glossa: null, reply: null });
    render(<CommunityPublishSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Attiva' }));
    expect(await screen.findByText(/: attivo/)).toBeInTheDocument();
    expect(api.ensurePublishing).toHaveBeenCalledWith({ fresh: true, start: true });
  });

  it('draws nothing where the app does not offer it', () => {
    app.offered = false;
    const { container } = render(<CommunityPublishSection />);
    expect(container).toBeEmptyDOMElement();
  });
});
