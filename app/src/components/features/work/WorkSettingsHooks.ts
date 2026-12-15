import { useCallback, useEffect, useRef, useState } from 'react';
import { WorkConflictError } from '../../../services/workService';
import { workChanged, workStore } from './workStore';

/** What `failureText` says when the failure carries no words of its own. */
export const NO_WORDS = 'Operazione non riuscita.';

/** The server's Italian `detail` of a failure (never a value we sent), or a fixed line. */
export function failureText(error: unknown): string {
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === 'string' && message ? message : NO_WORDS;
}

/** Reads once, after every write anywhere in Work (`workStore.version`) and on `reload`; a failure is a line, never a toast. */
export function useLoad<T>(read: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const version = workStore((s) => s.version);
  const readRef = useRef(read);
  const latest = useRef(0);
  useEffect(() => {
    readRef.current = read;
  });
  // Only the newest read counts: an older one that lands late must not overwrite a newer answer.
  const reload = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const answer = await readRef.current();
      if (mine !== latest.current) return;
      setData(answer);
      setError(null);
    } catch (e) {
      if (mine === latest.current) setError(failureText(e));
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
export function useWrite(reseed?: () => void) {
  const [note, setNote] = useState<WriteNote | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (write: () => Promise<unknown>, ok: string): Promise<boolean> => {
      setBusy(true);
      setNote(null);
      try {
        await write();
        workChanged();
        reseed?.();
        setNote({ kind: 'ok', text: ok });
        return true;
      } catch (e) {
        if (e instanceof WorkConflictError && e.stale) {
          workChanged();
          reseed?.();
          setNote({ kind: 'error', text: `${e.message} Ho riletto i dati: controlla e riprova.` });
        } else setNote({ kind: 'error', text: failureText(e) });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [reseed],
  );
  return { note, busy, run, clear: () => setNote(null) };
}

/**
 * The rows being edited: a copy of the server's. When the server's change (a write elsewhere in Work) the copy is taken
 * again only if nothing was edited; edited rows stay, and the save's version check catches a real conflict. `reseed` asks
 * for the next server answer to replace the rows anyway (after this screen's own save or stale answer: its rows carry
 * versions that are no longer the server's).
 *
 * The server replaces the whole list, and a row left out goes to the trash: `withUnseen(fresh)` is what to send, the rows
 * on screen and those of the list as it is now that this copy never had (an assistant or another window added them),
 * without the untouched ones that are gone meanwhile.
 */
export function useDraft<T extends { id: string }>(server: T[] | null) {
  const [draft, setDraft] = useState<T[]>([]);
  const [copied, setCopied] = useState<T[]>([]);
  const [seen, setSeen] = useState<T[] | null>(null);
  const [force, setForce] = useState(false);
  if (server !== seen) {
    const edited = seen !== null && JSON.stringify(seen) !== JSON.stringify(draft);
    setSeen(server);
    setForce(false);
    if (force || !edited) {
      setDraft(server ?? []);
      setCopied(server ?? []);
    }
  }
  const dirty = server !== null && JSON.stringify(server) !== JSON.stringify(draft);
  const reseed = useCallback(() => setForce(true), []);
  const withUnseen = (fresh: T[]): T[] => {
    const had = new Map(copied.map((row) => [row.id, JSON.stringify(row)]));
    const live = new Set(fresh.map((row) => row.id));
    const rows = draft.filter((row) => !row.id || live.has(row.id) || had.get(row.id) !== JSON.stringify(row));
    return [...rows, ...fresh.filter((row) => !had.has(row.id))];
  };
  return { draft, setDraft, dirty, reseed, withUnseen };
}

/** Replaces row `i` with a patch. */
export const patchAt = <T,>(rows: T[], i: number, patch: Partial<T>): T[] => rows.map((r, j) => (j === i ? { ...r, ...patch } : r));
