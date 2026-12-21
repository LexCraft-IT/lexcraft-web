import { apiClient } from './api';
import type { EsitoVoto, FiltriComunita, MotivoSegnalazione, SchedaPubblica } from '../types/comunita';

/**
 * Learn's community cards (`/api/lingo/comunita`): the public list, one card, the reader's vote, report and addition to
 * their review. The user's session only. The refusals carry their words in Italian (`detail`): `explain` reads them.
 */

/** What an apiClient rejection looks like (`services/api.ts`): its own `message`, and the body as the server sent it. */
interface ApiRejection {
  status?: number;
  message?: string;
  data?: { detail?: unknown };
}

/** The generic limiter's English answer: the client's own words say it better (`api.ts`). */
const GENERIC_LIMIT = 'Too many requests, please try again later';

/**
 * The server's words for a refusal, as it wrote them (the day's limit, «una scheda tua», «già segnalata»): the
 * interceptor's 429 message is the generic limiter's, which would hide the day's count. Otherwise the client's message.
 */
export function explain(error: unknown, fallback: string): string {
  const rejection = (error ?? {}) as ApiRejection;
  const detail = rejection.data?.detail;
  if ((rejection.status === 429 || rejection.status === 409) && typeof detail === 'string' && detail && detail !== GENERIC_LIMIT) return detail;
  return rejection.message || fallback;
}

export const comunitaService = {
  async list(filtri: FiltriComunita = {}): Promise<{ cards: SchedaPubblica[]; nextOffset: number | null }> {
    // An unset or empty filter is no filter: it never reaches the query string.
    const params = Object.fromEntries(Object.entries(filtri).filter(([, value]) => value !== undefined && value !== ''));
    const response = await apiClient.get('/lingo/comunita', { params });
    return response.data;
  },

  async get(id: string): Promise<SchedaPubblica> {
    const response = await apiClient.get(`/lingo/comunita/${encodeURIComponent(id)}`);
    return response.data;
  },

  /** «Utile» (1), «Non utile» (−1), or the vote taken back (0). 409 on one's own card, 429 over the day's limit. */
  async vote(id: string, valore: 1 | -1 | 0): Promise<EsitoVoto> {
    const response = await apiClient.put(`/lingo/comunita/${encodeURIComponent(id)}/voto`, { valore });
    return response.data;
  },

  /** One report per person and card: 409 when already sent or on one's own card, 429 over the day's limit. */
  async report(id: string, motivo: MotivoSegnalazione, dettagli?: string): Promise<void> {
    await apiClient.post(`/lingo/comunita/${encodeURIComponent(id)}/segnala`, dettagli ? { motivo, dettagli } : { motivo });
  },

  /** Into the reader's review; 409 on one's own card. */
  async add(id: string): Promise<void> {
    await apiClient.post(`/lingo/comunita/${encodeURIComponent(id)}/aggiungi`);
  },

  /** Out of the reader's review again. */
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/lingo/comunita/${encodeURIComponent(id)}/aggiungi`);
  },
};
