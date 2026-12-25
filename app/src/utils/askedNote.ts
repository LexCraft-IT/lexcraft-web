/**
 * The note or highlight a reader asked to see, from ⌘K or the Cronologia: left here as its article or decision opens,
 * taken once by the reading surface that holds it (`useAskedNote`). In memory only, one at a time; a request nobody
 * takes within a minute (the source did not open) is forgotten.
 */
export interface AskedNote { kind: 'note' | 'highlight'; id: string; /** The key it is stored under. */ wireKey: string; at: number }

const TTL_MS = 60_000;
let asked: AskedNote | null = null;
const listeners = new Set<() => void>();

function set(next: AskedNote | null) {
  asked = next;
  listeners.forEach((listener) => listener());
}

export const askNote = (kind: AskedNote['kind'], id: string, wireKey: string): void => set({ kind, id, wireKey, at: Date.now() });
/** Nothing of a person stays when their session ends. */
export const forgetAskedNote = (): void => set(null);
export const currentAskedNote = (): AskedNote | null => asked;
export function subscribeAskedNote(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** True once, for the surface that takes `note` while it is still the one asked. */
export function takeAskedNote(note: AskedNote): boolean {
  if (asked !== note) return false;
  set(null);
  return Date.now() - note.at <= TTL_MS;
}
