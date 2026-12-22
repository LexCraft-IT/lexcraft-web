import { apiClient } from '../../services/api';

/** A pending authorization request, as the server shows it to the consent page. */
export interface AuthorizationRequestView {
  id: string;
  client: {
    name: string | null;
    redirectHost: string;
    registeredAutomatically: boolean;
    /** The desktop app on one computer, or an application connected through MCP (G-659). */
    kind?: ConnectionKind;
    /**
     * For an application known by the address of its metadata document (CIMD, MCP 2026-07-28): the host that
     * publishes the document. Null for a registered one; absent from a server that does not know such applications.
     */
    idHost?: string | null;
    /** This request goes back to this computer, where the access passes to whatever program answers. */
    loopbackRedirect?: boolean;
  };
  scopes: { scope: string; label: string }[];
  /** The permission to delete, offered apart and unticked (MCP second round). */
  deletion?: { label: string; /** The connection already may delete: the box starts ticked, so a reconnect keeps it. */ granted?: boolean } | null;
  /**
   * Publishing in the community from the desktop app (G-851): offered apart, never ticked in advance, with the server's
   * approved words and their version. Null when the app does not ask for it; absent from an older server.
   */
  community?: CommunityConsent | null;
  expiresAt: string;
}

export interface CommunityConsent {
  version: number;
  label: string;
  intro: string;
  points: { strong: string; text: string }[];
  closing: string;
}

/** Which kind of client a connection is (G-659): LexCraft's desktop app on one computer, or an AI application (MCP). */
export type ConnectionKind = 'desktop' | 'mcp';

/** An application the user connected (an OAuth grant). */
export interface ConnectedApp {
  id: string;
  clientName: string | null;
  /** Absent from a server older than G-659: read as an MCP application. */
  kind?: ConnectionKind;
  redirectHost: string | null;
  /** For an application known by the address of its metadata document (CIMD): the host that publishes it. */
  idHost?: string | null;
  scopes: string[];
  /** Whether this connection may delete (into the trash, after the user's confirmation). */
  canDelete: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

/** What the «Collega la tua IA» page needs from the server: the MCP address and what each scope allows. */
export interface ConnectionInfo {
  /** The MCP server's address as a client is given it; null when this server has no MCP server running. */
  mcpUrl: string | null;
  scopes: { scope: string; label: string }[];
}

export const connectionsService = {
  async getConnectionInfo(): Promise<ConnectionInfo> {
    const response = await apiClient.get('/oauth/connection');
    return response.data;
  },
  async getRequest(requestId: string): Promise<AuthorizationRequestView> {
    const response = await apiClient.get(`/oauth/requests/${encodeURIComponent(requestId)}`);
    return response.data;
  },
  /**
   * `deviceName`: the name the lawyer gave the desktop app's computer (G-679, D5); sent only when there is one.
   * `communityConsentVersion`: the box to publish in the community ticked, with the version of the words shown.
   */
  async decide(requestId: string, approve: boolean, allowDelete = false, deviceName?: string, communityConsentVersion?: number): Promise<{ redirectTo: string }> {
    const body = { approve, allowDelete, ...(deviceName ? { deviceName } : {}), ...(communityConsentVersion !== undefined ? { communityConsentVersion } : {}) };
    const response = await apiClient.post(`/oauth/requests/${encodeURIComponent(requestId)}/decision`, body);
    return response.data;
  },
  async listConnectedApps(): Promise<ConnectedApp[]> {
    const response = await apiClient.get('/oauth/grants');
    return response.data;
  },
  async setCanDelete(grantId: string, canDelete: boolean): Promise<void> {
    await apiClient.patch(`/oauth/grants/${encodeURIComponent(grantId)}`, { canDelete });
  },
  async revoke(grantId: string): Promise<void> {
    await apiClient.delete(`/oauth/grants/${encodeURIComponent(grantId)}`);
  },
};
