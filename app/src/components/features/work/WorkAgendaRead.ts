import { useEffect, useRef, useState } from 'react';
import { formatDateItalianLong } from '../../../utils/dateUtils';
import { workStore } from './workStore';

/**
 * Reads one answer of the core for a view and reads it again when the event sheet closes (a write there may have moved
 * an event). `key` names what is asked (a person, a month): another key drops the old answer, so it never shows under
 * the new heading. A failed read keeps what was on screen and says so. Nothing read is logged.
 */
export function useWorkLoad<T>(read: () => Promise<T>, key: string) {
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean }>({ key, data: null, failed: false });
  const [tick, setTick] = useState(0);
  const sheet = workStore((s) => s.eventCode);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (sheet === null && wasOpen.current) setTick((n) => n + 1);
    wasOpen.current = sheet !== null;
  }, [sheet]);
  useEffect(() => {
    let live = true;
    read().then(
      (data) => live && setState({ key, data, failed: false }),
      () => live && setState((old) => ({ key, data: old.key === key ? old.data : null, failed: true })),
    );
    return () => {
      live = false;
    };
    // `read` is rebuilt at every render; what it asks is `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);
  const data = state.key === key ? state.data : null;
  return { data, failed: state.failed && state.key === key, loading: data === null && !(state.failed && state.key === key), reload: () => setTick((n) => n + 1) };
}

/** «Aggiornato al 10 marzo 2027», from the server's day. */
export const asOf = (today: string) => `Situazione al ${formatDateItalianLong(today)}.`;

