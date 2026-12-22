import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const post = vi.fn();
const del = vi.fn();
vi.mock('./api', () => ({ apiClient: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a), delete: (...a: unknown[]) => del(...a) } }));

import { connectMcpClient, isMcpTooSoon, isMcpUnavailable, listMcpConnections, revokeMcpConnection } from './localMcp';

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  del.mockReset();
});

describe('localMcp', () => {
  it('reads the list from /local/mcp/connections', async () => {
    get.mockResolvedValue({
      data: {
        available: true,
        connections: [{ id: 'c1', client: 'claude-code', access: 'read', createdAt: '2026-12-08T10:00:00.000Z', lastUsedAt: null }],
        pending: ['claude-desktop'],
      },
    });
    await expect(listMcpConnections()).resolves.toEqual({
      available: true,
      connections: [{ id: 'c1', client: 'claude-code', access: 'read', createdAt: '2026-12-08T10:00:00.000Z', lastUsedAt: null }],
      pending: ['claude-desktop'],
    });
    expect(get).toHaveBeenCalledWith('/local/mcp/connections');
  });

  it('reads a body that is not the list as unavailable, drops unknown clients and takes a missing access as full', async () => {
    get.mockResolvedValueOnce({ data: '<html></html>' });
    await expect(listMcpConnections()).resolves.toEqual({ available: false, connections: [], pending: [] });
    get.mockResolvedValueOnce({
      data: { available: true, connections: [{ id: 'a', client: 'chatgpt', createdAt: 'x', lastUsedAt: null }, { id: 'b', client: 'other', createdAt: 'x', lastUsedAt: null }], pending: ['chatgpt'] },
    });
    const list = await listMcpConnections();
    expect(list.connections.map((row) => [row.id, row.access])).toEqual([['b', 'full']]);
    expect(list.pending).toEqual([]);
  });

  it('asks a connection with the client and the access', async () => {
    post.mockResolvedValue({ status: 202, data: {} });
    await connectMcpClient('claude-desktop', 'read');
    expect(post).toHaveBeenCalledWith('/local/mcp/connect', { client: 'claude-desktop', access: 'read' });
  });

  it('revokes one connection by its id', async () => {
    del.mockResolvedValue({ status: 204 });
    await revokeMcpConnection('0a1b');
    expect(del).toHaveBeenCalledWith('/local/mcp/connections/0a1b');
  });

  it('knows a 429 too_soon and a 409 mcp_unavailable', () => {
    expect(isMcpTooSoon({ status: 429, data: { code: 'too_soon' } })).toBe(true);
    expect(isMcpTooSoon({ status: 429, data: { code: 'other' } })).toBe(false);
    expect(isMcpUnavailable({ status: 409, data: { code: 'mcp_unavailable' } })).toBe(true);
    expect(isMcpUnavailable({ status: 409, data: { code: 'online_unavailable' } })).toBe(false);
    expect(isMcpUnavailable(null)).toBe(false);
  });
});
