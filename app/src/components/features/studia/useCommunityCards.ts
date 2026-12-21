import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isOnlineSection } from '../../../services/api';
import { comunitaService } from '../../../services/comunitaService';
import type { FiltriComunita, SchedaPubblica } from '../../../types/comunita';

/** What the page asks: its filters and its order. The paging is the hook's. */
export type CommunityQuery = Omit<FiltriComunita, 'limit' | 'offset'>;

/**
 * The community's cards for «Schede della comunità», read page after page and merged (`GET /lingo/comunita`, the
 * server's `nextOffset`). A change of filters or order starts again from the first page; only the latest request may
 * write. `patch` changes one card in hand (a vote, an addition) without reading the list again.
 */
export function useCommunityCards(query: CommunityQuery) {
  const key = JSON.stringify(query);
  const [cards, setCards] = useState<SchedaPubblica[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [answeredKey, setAnsweredKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The desktop app: Learn lives online only. Not an error to show, nor to read again.
  const [onlineOnly, setOnlineOnly] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async (offset: number) => {
    const request = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const page = await comunitaService.list({ ...(JSON.parse(key) as CommunityQuery), ...(offset > 0 ? { offset } : {}) });
      if (request !== latest.current) return;
      setCards((before) => {
        if (offset === 0) return page.cards;
        const known = new Set(before.map((card) => card.id));
        return [...before, ...page.cards.filter((card) => !known.has(card.id))];
      });
      setNextOffset(page.nextOffset);
      setAnsweredKey(key);
    } catch (failure) {
      if (request !== latest.current) return;
      // Cards of another filter would be read as this one's.
      if (offset === 0) {
        setCards([]);
        setNextOffset(null);
        setAnsweredKey(key);
      }
      if (isOnlineSection(failure)) setOnlineOnly(true);
      else setError('Non riesco a leggere le schede della comunità. Riprova.');
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    void load(0);
  }, [load]);

  const loadMore = useCallback(() => {
    if (nextOffset !== null && !loading) void load(nextOffset);
  }, [load, loading, nextOffset]);
  const refresh = useCallback(() => load(0), [load]);

  const patch = useCallback((id: string, changes: Partial<SchedaPubblica>) => {
    setCards((before) => before.map((card) => (card.id === id ? { ...card, ...changes } : card)));
  }, []);

  const settled = !loading && answeredKey === key;
  return useMemo(
    () => ({ cards, loadMore, hasMore: nextOffset !== null, loading, settled, error, onlineOnly, refresh, patch }),
    [cards, loadMore, nextOffset, loading, settled, error, onlineOnly, refresh, patch],
  );
}
