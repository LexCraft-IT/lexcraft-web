import { apiClient } from './api';

/** What «Togli i miei contributi» did, kind by kind, as the server answers it (G-558). */
export interface ContributionsRemoved {
  glosse: { cancellate: number; svuotate: number };
  risposte: { cancellate: number; svuotate: number };
  validazioniForum: number;
  schede: { ritirate: number; cancellate: number; senzaNome: number };
  motivazioni: number;
}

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
  async removeContributions(password: string): Promise<ContributionsRemoved> {
    // The server does it in one transaction, which it lets run for two minutes.
    const response = await apiClient.post('/auth/contributions/remove', { password }, { timeout: 130_000 });
    return response.data;
  },
};
