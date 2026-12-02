import { useCallback, useEffect, useRef, useState } from 'react';
import { WorkConflictError } from '../../../services/workService';
import { workChanged, workStore } from './workStore';

/** The server's Italian `detail` of a failure (never a value we sent), or a fixed line. */
export function failureText(error: unknown): string {
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === 'string' && message ? message : 'Operazione non riuscita.';
}

/** Reads once, after every write anywhere in Work (`workStore.version`) and on `reload`; a failure is a line, never a toast. */
export function useLoad<T>(read: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const version = workStore((s) => s.version);
  const readRef = useRef(read);
  useEffect(() => {
    readRef.current = read;
  });
  const reload = useCallback(async () => {
    try {
      setData(await readRef.current());
      setError(null);
    } catch (e) {
      setError(failureText(e));
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload, version]);
  return { data, error, reload };
}

export interface WriteNote {
  kind: 'ok' | 'error';
  text: string;
}

/**
 * Runs a write: the answer is a line in a live region. A stale version says so in the server's words and reads again,
 * so the fresh rows are on screen; nothing is overwritten silently.
 */
export function useWrite() {
  const [note, setNote] = useState<WriteNote | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (write: () => Promise<unknown>, ok: string): Promise<boolean> => {
      setBusy(true);
      setNote(null);
      try {
        await write();
        workChanged();
        setNote({ kind: 'ok', text: ok });
        return true;
      } catch (e) {
        if (e instanceof WorkConflictError && e.stale) {
          workChanged();
          setNote({ kind: 'error', text: `${e.message} Ho riletto i dati: controlla e riprova.` });
        } else setNote({ kind: 'error', text: failureText(e) });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );
  return { note, busy, run, clear: () => setNote(null) };
}

/** The rows being edited: a copy of the server's, taken again whenever the server's change (after a save or a stale read). */
export function useDraft<T>(server: T[] | null) {
  const [draft, setDraft] = useState<T[]>([]);
  const [seen, setSeen] = useState<T[] | null>(null);
  if (server !== seen) {
    setSeen(server);
    setDraft(server ?? []);
  }
  const dirty = server !== null && JSON.stringify(server) !== JSON.stringify(draft);
  return { draft, setDraft, dirty };
}

/** Replaces row `i` with a patch. */
export const patchAt = <T,>(rows: T[], i: number, patch: Partial<T>): T[] => rows.map((r, j) => (j === i ? { ...r, ...patch } : r));
