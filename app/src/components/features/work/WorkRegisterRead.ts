import { useCallback, useEffect, useRef, useState } from 'react';
import { WorkConflictError } from '../../../services/workService';
import { workChanged, workStore } from './workStore';

/**
 * A read of Work, kept per view (never in the store): it reads again when `key` changes, after every write
 * (`workStore.version`) and on «Riprova». What was read stays on screen while it reads again or fails; a failure is
 * logged by its status only (a row may name a client).
 */
export function useWorkRead<T>(read: () => Promise<T>, key: string) {
  const version = workStore((s) => s.version);
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean; status?: number }>({ key, data: null, failed: false });
  const readRef = useRef(read);
  useEffect(() => {
    readRef.current = read;
  });
  useEffect(() => {
    let live = true;
    readRef.current().then(
      (data) => live && setState({ key, data, failed: false }),
      (error: { status?: number } | null) => {
        console.warn('[work] a read failed', error?.status ?? 'no answer');
        if (live) setState((s) => ({ key, data: s.key === key ? s.data : null, failed: true, status: error?.status }));
      },
    );
    return () => {
      live = false;
    };
  }, [key, version, tick]);
  const retry = useCallback(() => setTick((n) => n + 1), []);
  // Data read for another key is not this key's.
  const mine = state.key === key;
  return { data: mine ? state.data : null, failed: mine && state.failed, status: mine ? state.status : undefined, loading: !mine || (state.data === null && !state.failed), retry };
}

/** The server's own Italian words for a refusal (never repeats what was sent), else ours. */
export function workFailure(error: unknown, fallback: string): string {
  if (error instanceof WorkConflictError) return error.message;
  const failure = error as { status?: number; message?: unknown; data?: { error?: unknown } } | null;
  const words = typeof failure?.message === 'string' && failure.message.trim() ? failure.message : null;
  if (words && failure?.status && failure.status >= 400 && failure.status < 500) return words;
  // The write the import is making holds Work: a 503 `work_busy` says so in the server's words («Importazione in corso: riprovare tra poco.»).
  if (words && failure?.status === 503 && failure.data?.error === 'work_busy') return words;
  return fallback;
}

/**
 * Runs one write: `busy` while it travels, `error` in the server's words when it is refused. A write that landed, or a
 * refusal of a 4xx kind (a stale version, a gone row), makes the views read again, so the fresh row is shown, never
 * overwritten silently. Resolves to the answer, or undefined when refused.
 */
export function useWorkWrite() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const going = useRef(false);
  const run = useCallback(async <T,>(write: () => Promise<T>, fallback: string): Promise<T | undefined> => {
    // A second submit before the re-render (a double click, Enter twice) must not send the write again.
    if (going.current) return undefined;
    going.current = true;
    setBusy(true);
    setError(null);
    try {
      const answer = await write();
      workChanged();
      return answer;
    } catch (failure) {
      setError(workFailure(failure, fallback));
      const status = (failure as { status?: number } | null)?.status;
      if (status !== undefined && status >= 400 && status < 500) workChanged();
      return undefined;
    } finally {
      going.current = false;
      setBusy(false);
    }
  }, []);
  const clear = useCallback(() => setError(null), []);
  return { busy, error, run, clear };
}
