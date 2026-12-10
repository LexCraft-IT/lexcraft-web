import { apiClient } from './api';

/** What «Togli i miei contributi» did, kind by kind, as the server answers it (G-558). */
export interface ContributionsRemoved {
  glosse: { cancellate: number; svuotate: number };
  risposte: { cancellate: number; svuotate: number };
  validazioniForum: number;
  schede: { ritirate: number; cancellate: number; senzaNome: number };
  motivazioni: number;
}

export const accountService = {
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
