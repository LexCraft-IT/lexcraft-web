import { useRef, useState } from 'react';

/**
 * The pages after the first of a list the server pages: «Mostra altri» reads the next one and appends it. A fresh first
 * page (after a write) starts the list again, as the pages after it are not its own. Same shape as the entries' list.
 */
export function useMorePages<P, T>(page: P | null, firstOf: (page: P) => { rows: T[]; next: string | null }, read: (cursor: string) => Promise<{ rows: T[]; next: string | null }>) {
  const [more, setMore] = useState<T[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [seen, setSeen] = useState(page);
  // The first page a «Mostra altri» started from: an answer that comes back after the list started again (a day chosen,
  // a filter changed) belongs to the old list and is dropped.
  const current = useRef(page);
  current.current = page;
  if (page !== seen) {
    setSeen(page);
    setMore([]);
    setCursor(undefined);
    setFailed(false);
  }
  const first = page ? firstOf(page) : null;
  const next = cursor === undefined ? first?.next ?? null : cursor;
  const loadMore = async () => {
    if (!next) return;
    setLoading(true);
    setFailed(false);
    const from = page;
    try {
      const got = await read(next);
      if (current.current !== from) return;
      setMore((rows) => [...rows, ...got.rows]);
      setCursor(got.next);
    } catch {
      if (current.current === from) setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  return { rows: [...(first?.rows ?? []), ...more], next, loading, failed, loadMore };
}
