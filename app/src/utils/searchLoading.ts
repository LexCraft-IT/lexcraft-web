import { useSyncExternalStore } from 'react';

/**
 * What a search streaming many articles has brought so far, and the way to stop it. The search panel (which owns the
 * stream) writes it; the search field (which sits in the top bar, apart from the panel in the tree) shows it, so the
 * progress stands where the eye already is and never over the text being read.
 */
export interface SearchLoading {
  loaded: number;
  /** The articles the search expects; absent when the request does not say. */
  total?: number;
  /** Stops the stream; what already arrived stays on the table. */
  cancel: () => void;
}

let current: SearchLoading | null = null;
const listeners = new Set<() => void>();

/** Set by the panel at every article and cleared when the search ends. */
export function setSearchLoading(next: SearchLoading | null): void {
  current = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** The running search's progress, or null. */
export function useSearchLoading(): SearchLoading | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}
