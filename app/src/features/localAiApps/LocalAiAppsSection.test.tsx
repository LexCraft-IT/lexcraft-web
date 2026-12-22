import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const list = vi.fn();
const connect = vi.fn();
const revoke = vi.fn();
vi.mock('../../services/localMcp', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../services/localMcp')>()),
  listMcpConnections: (...args: unknown[]) => list(...args),
  connectMcpClient: (...args: unknown[]) => connect(...args),
  revokeMcpConnection: (...args: unknown[]) => revoke(...args),
}));

import { LocalAiAppsSection, MCP_POLL_LIMIT_MS, MCP_POLL_MS } from './LocalAiAppsSection';

const CODE = { id: 'c1', client: 'claude-code', access: 'full', createdAt: '2026-12-08T10:00:00.000Z', lastUsedAt: '2026-12-08T12:30:00.000Z' };
const DESKTOP = { id: 'c2', client: 'claude-desktop', access: 'read', createdAt: '2026-12-07T09:00:00.000Z', lastUsedAt: null };
const empty = { available: true, connections: [], pending: [] };

const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  list.mockReset().mockResolvedValue(empty);
  connect.mockReset().mockResolvedValue(undefined);
  revoke.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('LocalAiAppsSection', () => {
  it('says what connecting means, and offers the apps and the two accesses with the defaults', async () => {
    render(<LocalAiAppsSection />);
    expect(await screen.findByRole('heading', { name: 'App AI collegate' })).toBeInTheDocument();
    expect(screen.getByText(/Collega la tua IA: potrà fare quello che fai tu dall’app/)).toHaveTextContent(
      'le pratiche e Work, norme e sentenze, i dossier di studio e le note. Quello che legge viene inviato al servizio dell’IA che usi (per Claude, Anthropic), non passa per LexCraft. Le eliminazioni e le modifiche alle regole dei termini te le chiederà una per una.',
    );
    const app = screen.getByRole('combobox', { name: 'App' });
    expect(within(app).getAllByRole('option').map((option) => option.textContent)).toContain('Un’altra app AI');
    const access = screen.getByRole('combobox', { name: 'Accesso' });
    expect(within(access).getAllByRole('option').map((option) => option.textContent)).toEqual(['Leggere e modificare', 'Solo leggere']);
    expect(access).toHaveValue('full');
    expect(screen.getByText('Nessuna app AI collegata.')).toBeInTheDocument();
  });

  it('lists the connections: app, access, since when, last use or «Mai usata»', async () => {
    list.mockResolvedValue({ available: true, connections: [CODE, DESKTOP], pending: [] });
    render(<LocalAiAppsSection />);
    const [first, second] = await screen.findAllByRole('listitem');
    expect(within(first).getByText('Claude Code')).toBeInTheDocument();
    expect(within(first).getByText('Leggere e modificare')).toBeInTheDocument();
    expect(within(first).getByText(/Collegata il .*2026/)).toBeInTheDocument();
    expect(within(first).getByText(/Ultimo uso: .*2026/)).toBeInTheDocument();
    expect(within(second).getByText('Claude (app da scrivania)')).toBeInTheDocument();
    expect(within(second).getByText('Solo leggere')).toBeInTheDocument();
    expect(within(second).getByText('Mai usata')).toBeInTheDocument();
    expect(within(second).getByRole('button', { name: 'Scollega Claude (app da scrivania)' })).toBeInTheDocument();
  });

  it('not available in this build: says so and offers nothing', async () => {
    list.mockResolvedValue({ available: false, connections: [], pending: [] });
    render(<LocalAiAppsSection />);
    expect(await screen.findByText('Non disponibile in questa versione')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Collega/ })).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByText(/Collega la tua app AI/)).toBeNull();
  });

  it('offers every AI application the app configures, and posts the one chosen (T214)', async () => {
    render(<LocalAiAppsSection />);
    await settle();
    const options = within(screen.getByRole('combobox', { name: 'App' })).getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['Claude (app da scrivania)', 'Claude Code', 'Cursor', 'VS Code (Copilot)', 'Windsurf', 'Codex', 'Gemini CLI', 'LM Studio', 'Un’altra app AI']);
    fireEvent.change(screen.getByRole('combobox', { name: 'App' }), { target: { value: 'vscode' } });
    fireEvent.click(screen.getByRole('button', { name: 'Collega…' }));
    await settle();
    expect(connect).toHaveBeenCalledWith('vscode', 'full');
  });

  it('«Collega…» posts the chosen app and access, then waits for the dialog and polls every 2 s until the app is connected', async () => {
    vi.useFakeTimers();
    render(<LocalAiAppsSection />);
    await settle();
    fireEvent.change(screen.getByRole('combobox', { name: 'App' }), { target: { value: 'claude-code' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Accesso' }), { target: { value: 'read' } });
    fireEvent.click(screen.getByRole('button', { name: 'Collega…' }));
    await settle();
    expect(connect).toHaveBeenCalledTimes(1);
    expect(connect).toHaveBeenCalledWith('claude-code', 'read');
    expect(screen.getByRole('status')).toHaveTextContent('Conferma nella finestra di LexCraft');
    expect(screen.getByRole('button', { name: 'Collega…' })).toBeDisabled();

    list.mockClear();
    list.mockResolvedValue({ available: true, connections: [], pending: ['claude-code'] });
    await tick(MCP_POLL_MS);
    await tick(MCP_POLL_MS);
    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent('Conferma nella finestra di LexCraft');

    list.mockResolvedValue({ available: true, connections: [{ ...CODE, access: 'read' }], pending: [] });
    await tick(MCP_POLL_MS);
    expect(screen.getByText('Claude Code è collegata.')).toBeInTheDocument();
    expect(screen.queryByText('Conferma nella finestra di LexCraft')).toBeNull();
    expect(screen.getByRole('button', { name: 'Collega…' })).toBeEnabled();
    // The polling is over.
    list.mockClear();
    await tick(MCP_POLL_MS * 3);
    expect(list).not.toHaveBeenCalled();
  });

  it('the dialog answered «Annulla»: the wait ends with a notice, after one more look', async () => {
    vi.useFakeTimers();
    render(<LocalAiAppsSection />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega…' }));
    await settle();
    expect(connect).toHaveBeenCalledWith('claude-desktop', 'full');
    list.mockResolvedValue({ available: true, connections: [], pending: [] });
    await tick(MCP_POLL_MS);
    expect(screen.getByRole('status')).toHaveTextContent('Conferma nella finestra di LexCraft');
    await tick(MCP_POLL_MS);
    expect(screen.getByRole('alert')).toHaveTextContent('Collegamento non completato');
    expect(screen.getByRole('button', { name: 'Collega…' })).toBeEnabled();
  });

  it('gives up after two minutes without an answer', async () => {
    vi.useFakeTimers();
    render(<LocalAiAppsSection />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Collega…' }));
    await settle();
    list.mockResolvedValue({ available: true, connections: [], pending: ['claude-desktop'] });
    await tick(MCP_POLL_LIMIT_MS + MCP_POLL_MS);
    expect(screen.getByRole('alert')).toHaveTextContent('Nessuna risposta dalla finestra di LexCraft');
    expect(screen.getByRole('button', { name: 'Collega…' })).toBeEnabled();
  });

  it('a request already waiting as the page opens is waited for', async () => {
    list.mockResolvedValue({ available: true, connections: [], pending: ['other'] });
    render(<LocalAiAppsSection />);
    expect(await screen.findByRole('status')).toHaveTextContent('Conferma nella finestra di LexCraft');
    expect(screen.getByRole('button', { name: 'Collega…' })).toBeDisabled();
  });

  it('says a connection asked too soon, and one the app could not start', async () => {
    connect.mockRejectedValueOnce({ status: 429, data: { code: 'too_soon' } });
    render(<LocalAiAppsSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Collega…' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Attendi un attimo e riprova.');
    expect(screen.queryByText('Conferma nella finestra di LexCraft')).toBeNull();
    connect.mockRejectedValueOnce({ status: 500 });
    fireEvent.click(screen.getByRole('button', { name: 'Collega…' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Non sono riuscito ad avviare il collegamento. Riprova.'));
  });

  it('a 409 mcp_unavailable turns the section into «Non disponibile in questa versione»', async () => {
    connect.mockRejectedValueOnce({ status: 409, data: { code: 'mcp_unavailable' } });
    render(<LocalAiAppsSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Collega…' }));
    expect(await screen.findByText('Non disponibile in questa versione')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Collega…' })).toBeNull();
  });

  it('revokes only after a confirmation in the page, then drops the connection', async () => {
    list.mockResolvedValue({ available: true, connections: [CODE], pending: [] });
    render(<LocalAiAppsSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Scollega Claude Code' }));
    expect(revoke).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('alertdialog');
    await waitFor(() => expect(dialog).toHaveAttribute('data-ready'));
    list.mockResolvedValue(empty);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Scollega' }));
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('c1'));
    expect(screen.getByRole('button', { name: 'Scollega Claude Code' })).toBeDisabled();
    await waitFor(() => expect(screen.queryByRole('listitem')).toBeNull(), { timeout: 3000 });
    expect(screen.getByText('Nessuna app AI collegata.')).toBeInTheDocument();
  });

  it('«Annulla» in the confirmation revokes nothing', async () => {
    list.mockResolvedValue({ available: true, connections: [CODE], pending: [] });
    render(<LocalAiAppsSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Scollega Claude Code' }));
    const dialog = await screen.findByRole('alertdialog');
    await waitFor(() => expect(dialog).toHaveAttribute('data-ready'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Annulla' }));
    expect(revoke).not.toHaveBeenCalled();
    expect(within(screen.getByRole('listitem')).getByText('Claude Code')).toBeInTheDocument();
  });

  it('a failed revocation says so and keeps the connection', async () => {
    list.mockResolvedValue({ available: true, connections: [CODE], pending: [] });
    revoke.mockRejectedValue({ status: 500 });
    render(<LocalAiAppsSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Scollega Claude Code' }));
    const dialog = await screen.findByRole('alertdialog');
    await waitFor(() => expect(dialog).toHaveAttribute('data-ready'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Scollega' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Non sono riuscito a scollegare l’app. Riprova.');
    expect(within(screen.getByRole('listitem')).getByText('Claude Code')).toBeInTheDocument();
  });

  it('a list that cannot be read says so', async () => {
    list.mockRejectedValue({ status: 500 });
    render(<LocalAiAppsSection />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossibile caricare le app AI collegate.');
  });
});
