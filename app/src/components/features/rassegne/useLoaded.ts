import { useCallback, useEffect, useState } from 'react';
import { RassegneError } from '../../../services/rassegneService';
import { failureOf } from './useRassegne';
import type { VolumeSource } from './volumesMemory';

export type Loaded<T> =
  | { status: 'loading' }
  | { status: 'ready'; data: T }
  /** `http`: the answer's status, undefined when none came */
  | { status: 'error'; http: number | undefined };

interface Held<T> {
  source: VolumeSource<T>;
  attempt: number;
  value: Loaded<T>;
}

function first<T>(source: VolumeSource<T>): Loaded<T> {
  const here = source.peek();
  return here === undefined ? { status: 'loading' } : { status: 'ready', data: here };
}

/**
 * What a view of «Volumi» reads (`volumesMemory`): drawn at once when it is already in memory, asked otherwise.
 * `source` must keep its identity while it names the same thing (`useMemo`): another one starts again. `retry` asks
 * again after a failure (the memory forgot it).
 */
export function useLoaded<T>(source: VolumeSource<T>): { state: Loaded<T>; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [held, setHeld] = useState<Held<T>>(() => ({ source, attempt, value: first(source) }));
  const current = held.source === source && held.attempt === attempt;
  if (!current) setHeld({ source, attempt, value: first(source) }); // reset during render (set-state-in-effect rule)

  useEffect(() => {
    let cancelled = false;
    source.load().then(
      (data) => {
        if (cancelled) return;
        setHeld((prev) => (prev.source === source && prev.attempt === attempt && prev.value.status === 'ready'
          ? prev
          : { source, attempt, value: { status: 'ready', data } }));
      },
      (err: unknown) => {
        // A load nobody waits for any more (the page left, or an effect run twice) says nothing.
        if (cancelled) return;
        const http = err instanceof RassegneError ? err.status : undefined;
        // What was asked is not written: a status is enough to tell a failure from a volume that is not there.
        if (http !== 404) console.error('[rassegne] volumes load failed', { error: failureOf(err) });
        setHeld({ source, attempt, value: { status: 'error', http } });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [source, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state: current ? held.value : first(source), retry };
}
