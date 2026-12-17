import { useEffect } from 'react';
import { closeCompare, getCompareState } from '../../../hooks/useCompare';

/** The mark of the one history entry an open comparison holds; the router's own state is kept beside it. */
export const COMPARE_ENTRY = 'lexcraftCompare';

const isCompareEntry = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && (state as Record<string, unknown>)[COMPARE_ENTRY] === true;

const holdEntry = () => window.history.pushState({ ...(window.history.state ?? {}), [COMPARE_ENTRY]: true }, '');

// The Back the comparison asked for itself, on closing from its own controls, not yet arrived.
let leaving = false;
let listening = false;

/** One listener for the page, as the comparison is one for the page: it tells its own Back from the reader's. */
function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('popstate', () => {
    const onEntry = isCompareEntry(window.history.state);
    if (leaving) {
      leaving = false;
      // Opened again before its old entry went: it takes a new one.
      if (getCompareState().isOpen && !onEntry) holdEntry();
      return;
    }
    if (getCompareState().isOpen && !onEntry) closeCompare();
  });
}

/**
 * One way back to the text the comparison started from (P2): while the comparison is open it holds a single entry of
 * the browser's history, at the same address. Choosing another second source changes the comparison, not the history,
 * so one Back (the browser's, a phone's gesture) closes it and leaves the reader as it was, after any number of
 * substitutions; closing it from its own controls takes that entry away again, so no Back is left that does nothing.
 */
export function useCompareHistoryEntry(isOpen: boolean): void {
  useEffect(() => {
    if (!isOpen) return;
    listen();
    if (!leaving && !isCompareEntry(window.history.state)) holdEntry();
    return () => {
      // Read after this task, so that an effect run twice (React's strict mode, a remount) finds the comparison open
      // again and keeps the entry.
      window.setTimeout(() => {
        if (getCompareState().isOpen || leaving || !isCompareEntry(window.history.state)) return;
        leaving = true;
        window.history.back();
      }, 0);
    };
  }, [isOpen]);
}
