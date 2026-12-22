import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

const listConnectedApps = vi.fn();
const revoke = vi.fn();
const setCanDelete = vi.fn();
vi.mock('../connectionsService', () => ({
  connectionsService: {
    listConnectedApps: (...args: unknown[]) => listConnectedApps(...args),
    revoke: (...args: unknown[]) => revoke(...args),
    setCanDelete: (...args: unknown[]) => setCanDelete(...args),
  },
}));

import { ConnectedAppsSection } from '../ConnectedAppsSection';

const APP = {
  id: 'grant-1',
  clientName: 'Claude Code',
  redirectHost: '127.0.0.1',
  scopes: ['dossier:read', 'dossier:write'],
  canDelete: false,
  createdAt: '2026-10-04T10:00:00.000Z',
  lastUsedAt: '2026-10-04T12:30:00.000Z',
};

beforeEach(() => {
  listConnectedApps.mockReset();
  revoke.mockReset();
  setCanDelete.mockReset();
});

describe('ConnectedAppsSection', () => {
  it('lists the connected applications with since when and last use', async () => {
    listConnectedApps.mockResolvedValue([APP]);
    render(<ConnectedAppsSection />);
    const item = await screen.findByRole('listitem');
    expect(within(item).getByText('Claude Code')).toBeInTheDocument();
    expect(within(item).getByText(/collegata il/i)).toBeInTheDocument();
    expect(within(item).getByText(/ultimo uso/i)).toBeInTheDocument();
  });

  it('tells LexCraft on a computer from an AI application, and offers deletion only to the latter (G-659)', async () => {
    const desktop = { ...APP, id: 'grant-2', clientName: 'LexCraft — MacBook (macOS 27.2)', kind: 'desktop' as const, scopes: ['sources:read'] };
    listConnectedApps.mockResolvedValue([{ ...APP, kind: 'mcp' as const }, desktop]);
    render(<ConnectedAppsSection />);
    const [mcp, computer] = await screen.findAllByRole('listitem');
    expect(within(mcp).getByText('App AI collegata')).toBeInTheDocument();
    expect(within(mcp).getByRole('switch')).toBeInTheDocument();
    expect(within(computer).getByText('App LexCraft sul computer')).toBeInTheDocument();
    expect(within(computer).queryByRole('switch')).toBeNull();
    expect(within(computer).getByRole('button', { name: 'Revoca LexCraft — MacBook (macOS 27.2)' })).toBeInTheDocument();
  });

  it('names the host that publishes an application known by the address of its document', async () => {
    listConnectedApps.mockResolvedValue([{ ...APP, kind: 'mcp' as const, idHost: 'client.example' }, { ...APP, id: 'grant-3', kind: 'mcp' as const, idHost: null }]);
    render(<ConnectedAppsSection />);
    const [published, registered] = await screen.findAllByRole('listitem');
    expect(within(published).getByText(/documento pubblicato da/i)).toHaveTextContent('client.example');
    expect(within(registered).queryByText(/documento pubblicato da/i)).toBeNull();
  });

  it('says when there is none', async () => {
    listConnectedApps.mockResolvedValue([]);
    render(<ConnectedAppsSection />);
    expect(await screen.findByText(/nessuna applicazione collegata/i)).toBeInTheDocument();
  });

  it('in the desktop app (an online section) says so quietly, not the server\'s words (G-677)', async () => {
    listConnectedApps.mockRejectedValue({ status: 503, message: 'Sezione online: in questa versione dell\'app non è disponibile senza il server.', data: { code: 'online_section' } });
    render(<ConnectedAppsSection />);
    expect(await screen.findByRole('status')).toHaveTextContent('Collegare un’app AI si fa sul web di LexCraft.');
    expect(screen.queryByText(/Sezione online/)).toBeNull();
    expect(screen.queryByText(/nessuna applicazione collegata/i)).toBeNull();
  });

  it('a list that fails otherwise (a 500) still says why', async () => {
    listConnectedApps.mockRejectedValue({ status: 500, message: 'Errore del server' });
    render(<ConnectedAppsSection />);
    expect(await screen.findByText('Errore del server')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('revokes only after a confirmation, then drops the application from the list', async () => {
    listConnectedApps.mockResolvedValue([APP]);
    revoke.mockResolvedValue(undefined);
    render(<ConnectedAppsSection />);
    fireEvent.click(await screen.findByRole('button', { name: /revoca claude code/i }));
    expect(revoke).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('alertdialog');
    // Its buttons answer once they have risen into sight (K1b).
    await waitFor(() => expect(dialog).toHaveAttribute('data-ready'));
    fireEvent.click(within(dialog).getByRole('button', { name: /^revoca$/i }));
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('grant-1'));
    // The row waits for «Revocata ✓» over its button (K1b), and cannot be revoked twice meanwhile.
    expect(screen.getByText('Claude Code')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /revoca claude code/i })).toBeDisabled();
    await waitFor(() => expect(screen.queryByText('Claude Code')).toBeNull(), { timeout: 3000 });
  });

  it('two apps revoked in a row both go, each once its tick has been said, and the confirmation keeps its words while it leaves', async () => {
    const OTHER = { ...APP, id: 'grant-2', clientName: 'LibreLex' };
    listConnectedApps.mockResolvedValue([APP, OTHER]);
    revoke.mockResolvedValue(undefined);
    render(<ConnectedAppsSection />);
    for (const [name, app] of [[/revoca claude code/i, 'Claude Code'], [/revoca librelex/i, 'LibreLex']] as const) {
      fireEvent.click(await screen.findByRole('button', { name }));
      const dialog = await screen.findByRole('alertdialog');
      await waitFor(() => expect(dialog).toHaveAttribute('data-ready'));
      fireEvent.click(within(dialog).getByRole('button', { name: /^revoca$/i }));
      // Leaving, it still names the app it revoked.
      expect(dialog).toHaveTextContent(`${app} non potrà più accedere`);
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull(), { timeout: 2000 });
    }
    await waitFor(() => {
      expect(screen.queryByText('Claude Code')).toBeNull();
      expect(screen.queryByText('LibreLex')).toBeNull();
    }, { timeout: 5000 });
  });

  it('switches the permission to delete for one connection', async () => {
    listConnectedApps.mockResolvedValue([APP]);
    setCanDelete.mockResolvedValue(undefined);
    render(<ConnectedAppsSection />);
    const toggle = await screen.findByRole('switch', { name: /può eliminare dossier di studio, voci e schede/i });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(setCanDelete).toHaveBeenCalledWith('grant-1', true));
    await waitFor(() => expect(toggle).toBeChecked());
  });

  it('cannot be switched again while a change is on its way (review of PR 3, M4)', async () => {
    listConnectedApps.mockResolvedValue([APP]);
    let finish: () => void = () => undefined;
    setCanDelete.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    render(<ConnectedAppsSection />);
    const toggle = await screen.findByRole('switch', { name: /può eliminare/i });
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toBeDisabled());
    fireEvent.click(toggle);
    expect(setCanDelete).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(toggle).not.toBeDisabled());
  });

  it('puts the switch back and says why when the change fails', async () => {
    listConnectedApps.mockResolvedValue([{ ...APP, canDelete: true }]);
    setCanDelete.mockRejectedValue({ status: 500, message: 'Errore del server' });
    render(<ConnectedAppsSection />);
    const toggle = await screen.findByRole('switch', { name: /può eliminare/i });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/errore del server/i));
    expect(toggle).toBeChecked();
  });

  it('keeps the application when the revocation is cancelled', async () => {
    listConnectedApps.mockResolvedValue([APP]);
    render(<ConnectedAppsSection />);
    fireEvent.click(await screen.findByRole('button', { name: /revoca claude code/i }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: /annulla/i }));
    expect(revoke).not.toHaveBeenCalled();
    expect(screen.getByText('Claude Code')).toBeInTheDocument();
  });
});
