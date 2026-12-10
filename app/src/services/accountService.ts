import { apiClient } from './api';

/** An open session of the web: one browser on one device, as the server lists it (the most recently used first). */
export interface WebSession {
  id: string;
  /** The browser and the system («Firefox su macOS»): all the server keeps, never an address or a place. */
  label: string;
  created_at: string;
  /** Written at most every ten minutes. */
  last_used_at: string;
  /** The session this page is using. */
  current: boolean;
}

export const accountService = {
  async listSessions(): Promise<WebSession[]> {
    const response = await apiClient.get('/auth/sessions');
    return response.data;
  },
  async endSession(id: string): Promise<void> {
    await apiClient.delete(`/auth/sessions/${encodeURIComponent(id)}`);
  },
  async exportData(): Promise<unknown> {
    const response = await apiClient.get('/auth/export');
    return response.data;
  },
  async deleteAccount(password: string, confirmation: string): Promise<void> {
    await apiClient.delete('/auth/account', { data: { password, confirmation } });
  },
};
