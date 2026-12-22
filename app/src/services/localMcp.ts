/**
 * The desktop app's «App AI collegate» (spec 2026-12-08-desktop-local-mcp-design.md §5): the lawyer connects his own AI
 * application to the Work held in the app. These routes are the local server's own and exist only in the app. The page
 * never sees a token: the app's native dialog asks the lawyer, the shell writes the application's configuration, and the
 * server only lists what is connected. Writes carry `X-VisuaLex-Client: web` (the axios client's default).
 */
import { apiClient } from './api';

// The applications the app's shell configures (T214, D6: every one it finds); `other`: the lawyer copies the entry.
export const MCP_CLIENTS = ['claude-desktop', 'claude-code', 'cursor', 'vscode', 'windsurf', 'codex', 'gemini', 'lm-studio', 'other'] as const;
export type McpClient = (typeof MCP_CLIENTS)[number];

export const MCP_ACCESSES = ['full', 'read'] as const;
export type McpAccess = (typeof MCP_ACCESSES)[number];

export interface McpConnection {
  id: string;
  client: McpClient;
  access: McpAccess;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface McpConnections {
  /** This build can connect AI applications (the local server has the channel). */
  available: boolean;
  connections: McpConnection[];
  /** The applications whose connection waits for the lawyer's answer in the app's dialog. */
  pending: McpClient[];
}

const isClient = (value: unknown): value is McpClient => (MCP_CLIENTS as readonly unknown[]).includes(value);

export async function listMcpConnections(): Promise<McpConnections> {
  const response = await apiClient.get('/local/mcp/connections');
  const body = (response.data ?? {}) as Partial<McpConnections>;
  const connections = Array.isArray(body.connections) ? body.connections : [];
  return {
    available: body.available === true,
    connections: connections.filter((row) => isClient(row?.client)).map((row) => ({ ...row, access: row.access === 'read' ? 'read' : 'full' })),
    pending: Array.isArray(body.pending) ? body.pending.filter(isClient) : [],
  };
}

/** Asks the app to connect `client` (202): the app's own dialog then asks the lawyer. */
export async function connectMcpClient(client: McpClient, access: McpAccess): Promise<void> {
  await apiClient.post('/local/mcp/connect', { client, access });
}

export async function revokeMcpConnection(id: string): Promise<void> {
  await apiClient.delete(`/local/mcp/connections/${encodeURIComponent(id)}`);
}

const codeOf = (error: unknown): { status?: unknown; code?: unknown } => {
  const failure = error as { status?: unknown; data?: { code?: unknown } } | null;
  return { status: failure?.status, code: failure?.data?.code };
};

/** A connection asked again within two seconds of the last one (429 `too_soon`). */
export const isMcpTooSoon = (error: unknown): boolean => {
  const { status, code } = codeOf(error);
  return status === 429 && code === 'too_soon';
};

/** This build has no channel for AI applications (409 `mcp_unavailable`). */
export const isMcpUnavailable = (error: unknown): boolean => {
  const { status, code } = codeOf(error);
  return status === 409 && code === 'mcp_unavailable';
};
