import { apiClient } from './api';
import type { ElencoTracce, PaginaTracce, SessioneSenzaScritto, Traccia, TracciaInLista } from '../types/tracce';

const TRACCE = '/lingo/simulazioni/tracce';
/** The server's largest page. */
const PAGE = 100;

/**
 * The exam traces (`/api/lingo/simulazioni/tracce`), read only. Behind the switch `lingo_traces`: off, every route
 * answers 404. The answer key and the guide to the correction are never sent to a browser, and no essay is sent here.
 */
export const tracceService = {
  /** The whole bank, page after page: the list filters and searches it in the browser. */
  async list(): Promise<ElencoTracce> {
    const all: TracciaInLista[] = [];
    let senzaScritto: SessioneSenzaScritto[] = [];
    for (;;) {
      const { data } = await apiClient.get<PaginaTracce>(TRACCE, { params: { limit: PAGE, offset: all.length } });
      all.push(...data.items);
      senzaScritto = data.sessioniSenzaScritto ?? senzaScritto;
      if (data.items.length === 0 || all.length >= data.total) return { tracce: all, sessioniSenzaScritto: senzaScritto };
    }
  },

  async get(id: string): Promise<Traccia> {
    const response = await apiClient.get<Traccia>(`${TRACCE}/${encodeURIComponent(id)}`);
    return response.data;
  },
};
