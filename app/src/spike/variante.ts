// Spike (branch spike/scrivania-layout, never merged): which trial layout of the reading surface is on, drawn as
// attributes of <html> that `scrivania.css` and `banco.css` key on (the layouts are CSS over the app's own DOM, plus a
// few inert `data-spike-*` hooks). Ramo «banco» (Luca 26-11): variant B and the dense text, fixed; no switch, no storage.

import { useSyncExternalStore } from 'react';

export type Variant = '0' | 'a' | 'b' | 'c';

let current: Variant = '0';
const listeners = new Set<() => void>();

/** The trial layout that is on: for the few components whose structure, not only their CSS, a variant changes. */
export function useVariante(): Variant {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

function apply(variant: Variant, dense: boolean): void {
  const root = document.documentElement;
  current = variant;
  listeners.forEach((listener) => listener());
  if (variant === '0') {
    delete root.dataset.variante;
    delete root.dataset.stretta;
  } else {
    root.dataset.variante = variant;
    root.dataset.stretta = '';
  }
  if (dense) root.dataset.testo = 'fitto';
  else delete root.dataset.testo;
  // The reader measures itself (the notes' column, the glosses' margin, the sticky heads): let it measure again.
  window.dispatchEvent(new Event('resize'));
}

export function startScrivaniaSpike(): void {
  // Ramo «banco» (Luca 26-11: «fammi vedere solamente il B … lo preferisco fitto»): variant B and the dense text, always;
  // no switch over the page. `drawSwitch` stays for the other branches of the trial.
  apply('b', true);
}

// Ramo «banco» (Luca 26-11: «non posso rimuovere la giurisprudenza … devo chiudere tutto il tavolo»): the B panel can be
// closed and opened again; the choice holds for every text read, and is remembered in this browser (Guglielmo, 17/12:
// «si possa nascondere il box con le note e la giurisprudenza»).
const PANEL_CLOSED_KEY = 'lexcraft:a-margine-chiuso';
function readPanelClosed(): boolean {
  try {
    return window.localStorage.getItem(PANEL_CLOSED_KEY) === '1';
  } catch {
    return false;
  }
}
let panelClosed = readPanelClosed();
const panelListeners = new Set<() => void>();
export function usePanelClosed(): [boolean, (closed: boolean) => void] {
  const closed = useSyncExternalStore(
    (listener) => {
      panelListeners.add(listener);
      return () => panelListeners.delete(listener);
    },
    () => panelClosed,
  );
  const set = (next: boolean) => {
    panelClosed = next;
    try {
      if (next) window.localStorage.setItem(PANEL_CLOSED_KEY, '1');
      else window.localStorage.removeItem(PANEL_CLOSED_KEY);
    } catch {
      // A browser that keeps nothing: the choice holds until the page reloads.
    }
    panelListeners.forEach((listener) => listener());
    window.dispatchEvent(new Event('resize'));
  };
  return [closed, set];
}

/** Tests only: the switch as a fresh page reads it. */
export function _resetPanelClosedForTests(): void {
  panelClosed = readPanelClosed();
  panelListeners.forEach((listener) => listener());
}
