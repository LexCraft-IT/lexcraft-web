import { useCallback, useState } from 'react';

/** Beside the text or under it: the two places open differently, and each remembers its own choices. */
const storageKey = (beside: boolean, id: string) => `visualex:margin-voice:${beside ? 'beside' : 'below'}:${id}`;

function stored(beside: boolean, id: string): boolean | null {
  try {
    const value = window.sessionStorage.getItem(storageKey(beside, id));
    return value === '1' ? true : value === '0' ? false : null;
  } catch {
    return null;
  }
}

function store(beside: boolean, id: string, open: boolean): void {
  try {
    window.sessionStorage.setItem(storageKey(beside, id), open ? '1' : '0');
  } catch {
    // a tab without storage starts every text from the places' own state
  }
}

export interface MarginVoices {
  isOpen: (id: string) => boolean;
  toggle: (id: string, open: boolean) => void;
}

/**
 * Which voices of «A margine» are open (R4, G-811). Beside the text every voice is open: the column is there to be
 * seen at a glance; under the text (below 1100 px, G-740) every one is closed, so the page ends with their titles and
 * not with seven lists. What the reader opens or closes holds for the session and for the next text read in this
 * browser tab, in that place: who closes «Schede di studio» beside the text does not find it open on the next article.
 */
export function useMarginVoices(beside: boolean): MarginVoices {
  // The reader's own choices in this reader, over the session's; read from storage as a voice is first asked.
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const isOpen = useCallback((id: string) => {
    const key = storageKey(beside, id);
    return chosen[key] ?? stored(beside, id) ?? beside;
  }, [beside, chosen]);
  const toggle = useCallback((id: string, open: boolean) => {
    store(beside, id, open);
    setChosen((was) => ({ ...was, [storageKey(beside, id)]: open }));
  }, [beside]);
  return { isOpen, toggle };
}
