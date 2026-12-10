import { useCallback, useRef, useState } from 'react';
import { WorkConflictError } from '../../../../services/workService';
import { workChanged } from '../workStore';
import { studioFailure } from './studioText';

/**
 * One write of the studio. `error` is a sentence (the server's words and what to do); `stale` is true when the row was
 * changed elsewhere: the views read again; a form open on the old version stays open (what was typed is kept) and sends only its own changes.
 */
export function useStudioWrite() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const going = useRef(false);
  const run = useCallback(async <T,>(write: () => Promise<T>, fallback: string): Promise<{ ok: true; value: T } | { ok: false; stale: boolean; code: string | null }> => {
    if (going.current) return { ok: false, stale: false, code: null };
    going.current = true;
    setBusy(true);
    setError(null);
    setStale(false);
    try {
      const value = await write();
      workChanged();
      return { ok: true, value };
    } catch (failure) {
      const conflict = failure instanceof WorkConflictError ? failure : null;
      setError(studioFailure(failure, fallback));
      setStale(Boolean(conflict?.stale));
      const status = (failure as { status?: number } | null)?.status;
      if (status !== undefined && status >= 400 && status < 500) workChanged();
      return { ok: false, stale: Boolean(conflict?.stale), code: conflict?.code ?? null };
    } finally {
      going.current = false;
      setBusy(false);
    }
  }, []);
  const clear = useCallback(() => { setError(null); setStale(false); }, []);
  return { busy, error, stale, run, clear };
}
