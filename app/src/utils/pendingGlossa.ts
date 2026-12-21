/**
 * A glossa asked for by a decision's address (`/sentenze/…?glossa=<id>`, T212): the Forum's «Passaggi delle sentenze»
 * links a shared passage so. `DecisionAddress` leaves the id here as it queues the decision; the decision's reading
 * surface takes it once that glossa is among its own and lands in the text, opens it and brings its words into view.
 * One at a time, in memory only, and short-lived: a request nobody takes within a minute is forgotten.
 */
const TTL_MS = 60_000;
const GLOSSA_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let pending: { id: string; at: number } | null = null;

/** Leaves the id of a glossa to open; an id that is not a glossa's is ignored. */
export function requestGlossa(id: string | null | undefined, now: number = Date.now()): void {
  pending = id && GLOSSA_ID.test(id) ? { id: id.toLowerCase(), at: now } : null;
}

/** The id asked for, when `has` says it is this surface's: taken once. */
export function takeGlossa(has: (id: string) => boolean, now: number = Date.now()): string | null {
  if (!pending) return null;
  if (now - pending.at > TTL_MS) {
    pending = null;
    return null;
  }
  if (!has(pending.id)) return null;
  const { id } = pending;
  pending = null;
  return id;
}
