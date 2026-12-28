import { useEffect } from 'react';
import { closeCompare, getCompareState, takeClosedByNavigation } from '../../../hooks/useCompare';

/** The mark of the one history entry an open comparison holds; the router's own state is kept beside it. */
export const COMPARE_ENTRY = 'lexcraftCompare';
const ENTRY_ID = 'lexcraftCompareId';

type Entry = Record<string, unknown> | null;
const current = (): Entry => window.history.state as Entry;
const isCompareEntry = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && (state as Record<string, unknown>)[COMPARE_ENTRY] === true;
// The router's place in the history (React Router's `idx`): which way a Back or a Forward went.
const placeOf = (state: Entry): number | null => (typeof state?.idx === 'number' ? state.idx : null);

let nextId = 1;
// The entry the open comparison holds now (a reopening may take a new one from the listener).
let heldId: number | undefined;
const holdEntry = (): void => {
  heldId = nextId++;
  window.history.pushState({ ...(current() ?? {}), [COMPARE_ENTRY]: true, [ENTRY_ID]: heldId }, '');
};

// The Back the comparison asked for itself, on closing from its own controls, not yet arrived.
let leaving = false;
let listening = false;
// Entries left behind a page opened over the comparison: they cannot be taken out of the middle of the history, so a
// Back or a Forward that lands on one goes on, the same way, to the page beyond. Kept in memory only: after a reload a
// Forward onto such an entry goes back instead, as onto any entry of a closed comparison.
const stranded = new Set<number>();
let lastPlace: number | null = null;

/** One listener for the page, as the comparison is one for the page: it tells its own Back from the reader's. */
function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('popstate', () => {
    const state = current();
    const onEntry = isCompareEntry(state);
    const from = lastPlace;
    lastPlace = placeOf(state);
    if (leaving) {
      leaving = false;
      // Opened again before its old entry went: it takes a new one.
      if (getCompareState().isOpen && !onEntry) holdEntry();
      return;
    }
    if (getCompareState().isOpen) {
      if (!onEntry) closeCompare();
      return;
    }
    // An entry of a comparison already closed is no step of its own: on past it, the way the user went.
    if (!onEntry) return;
    const forward = stranded.has(state?.[ENTRY_ID] as number) && from !== null && lastPlace !== null && from <= lastPlace;
    if (forward) window.history.forward();
    else window.history.back();
  });
}

/**
 * One way back to the text the comparison started from (P2): while the comparison is open it holds a single entry of
 * the browser's history, at the same address. Choosing another second source changes the comparison, not the history,
 * so one Back (the browser's, a phone's gesture) closes it and leaves the reader as it was, after any number of
 * substitutions; closing it from its own controls takes that entry away again, so no Back is left that does nothing.
 * A change of page closes it too (`closeCompareForNavigation`): its entry, behind the new page, is then passed over.
 */
export function useCompareHistoryEntry(isOpen: boolean): void {
  useEffect(() => {
    if (!isOpen) return;
    listen();
    takeClosedByNavigation(); // a reason left from a closing this entry never saw
    if (!leaving && !isCompareEntry(current())) holdEntry();
    else if (isCompareEntry(current())) heldId = current()?.[ENTRY_ID] as number | undefined;
    return () => {
      // Read once React has run its effects, so that an effect run twice (strict mode, a remount) finds the comparison
      // open again and keeps the entry. A microtask, not a timer: a timer could fire when the page was already gone.
      queueMicrotask(() => {
        if (getCompareState().isOpen) return;
        if (takeClosedByNavigation()) {
          if (heldId !== undefined) stranded.add(heldId);
          lastPlace = placeOf(current());
          return;
        }
        if (leaving || !isCompareEntry(current())) return;
        leaving = true;
        window.history.back();
      });
    };
  }, [isOpen]);
}
