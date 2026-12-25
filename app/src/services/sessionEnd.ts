/**
 * What this browser keeps of a person, and the one way it is taken away when a session ends (scan A.5).
 *
 * Every key the web writes to `localStorage` or `sessionStorage` is listed in `BROWSER_STORAGE` with what it
 * holds; `browserStorageInventory.test.ts` reads the sources and fails on a key that is not listed, so a new
 * key is classified before it ships. A session ends by an explicit logout, by a refresh the server refused
 * (`handleUnauthenticated`), by an account deletion, or because a different person signs in on this browser
 * (`claimBrowserFor`): every path calls `forgetUserData`.
 *
 * No imports from the app: `services/api.ts` calls it, and the store's own reset (which imports the services)
 * reaches it through `onSessionEnd`, registered by `userDataReset.ts`.
 */

export type StorageArea = 'local' | 'session';

/**
 * - `user`: copies of server data or traces of use — removed at every session end.
 * - `only-copy`: the person's work that exists nowhere else (no copy on the server). Never removed when a session
 *   ends: it is parked under the owner's id (`visualex.parked.<id>`), out of the app's sight, and given back to
 *   the same person at their next sign-in (`claimBrowserFor`). Only an account deletion removes it.
 * - `store`: the app store's persisted value; its per-user part (the practices) is emptied by the store's
 *   `clearUserData`, which runs through `onSessionEnd`; the rest (settings, panel positions) is the device's.
 * - `auth`: the tokens and the session's own bookkeeping, handled by the sign-in code.
 * - `device`: a preference of this browser (a width, a grouping, a tour seen), with nothing of the person.
 */
export type StorageKind = 'user' | 'only-copy' | 'store' | 'auth' | 'device';

export interface StorageEntry {
  area: StorageArea;
  /** The key, or a prefix ending in `*` for a family of keys (one per tab, for instance). */
  key: string;
  kind: StorageKind;
  what: string;
}

/** The key that names whose data this browser holds: a user id, read at the next sign-in. */
export const OWNER_KEY = 'visualex.user-data-owner';

export const BROWSER_STORAGE: readonly StorageEntry[] = [
  // auth
  { area: 'local', key: OWNER_KEY, kind: 'auth', what: 'the id of the person whose data this browser holds' },
  { area: 'local', key: 'lexcraft.logout-pending', kind: 'auth', what: 'a sign-out the server did not confirm, sent again at the next load (A.1)' },
  { area: 'session', key: 'vlx:return-to', kind: 'auth', what: 'the page to go back to after signing in again: for the same person only, within the hour (utils/returnTo.ts)' },
  // the store
  { area: 'local', key: 'visualex-storage', kind: 'store', what: 'settings, panel positions, and the Ricerca practices of before LC60 until the riquadro is answered (only copy: parked, see PARKED_STORE_FIELDS)' },
  // only copy
  { area: 'local', key: 'visualex.parked.*', kind: 'auth', what: 'the only-copy work of a person, parked when their session ended; deleted thirty days later (PARKED_LIFETIME_MS)' },
  // user
  { area: 'local', key: 'visualex-storage.v0-backup', kind: 'only-copy', what: 'the copy of the old saved tabs, before the practices' },
  { area: 'local', key: 'merlt-qa-thread-v1', kind: 'only-copy', what: 'the assistant thread with its full answers (the server keeps a history, not this thread)' },
  { area: 'session', key: 'lexcraft.ricerca.aperta', kind: 'user', what: 'which articles and decisions are open in the Ricerca, never their texts, written as the page goes so that a reload brings them back; read once, for the same person (store/readingBench.ts)' },
  { area: 'session', key: 'merlt-graph-breadcrumb', kind: 'user', what: 'the last norms opened in the graph' },
  { area: 'local', key: 'visualex.studia.visto', kind: 'user', what: 'Gymnasium: the points and level last seen' },
  { area: 'local', key: 'visualex.studia.festeggiato', kind: 'user', what: 'Gymnasium: the day the goal was last celebrated' },
  { area: 'local', key: 'visualex.studia.ripasso.materia', kind: 'user', what: 'Gymnasium: the subject chosen for review' },
  { area: 'local', key: 'visualex.studia.valida.materia', kind: 'user', what: 'Gymnasium: the subject chosen for validation' },
  { area: 'local', key: 'visualex.studia.percorsi.passo', kind: 'user', what: 'Gymnasium: the step reached in each module' },
  { area: 'session', key: 'visualex.studia.percorsi.lavoro', kind: 'user', what: 'Gymnasium: the work on a module in this tab' },
  { area: 'local', key: 'visualex.studia.simulazione', kind: 'only-copy', what: 'Learn: the essays of the written-test simulations, one per exam trace, with the trace, the start and the hand-in (never sent to the server)' },
  { area: 'session', key: 'visualex.opus.todoist-import', kind: 'user', what: 'Todoist CSV import, per practice and file (size and date, no name): the ids of the rows already created and of their tasks, no task text; replaced by the import\'s day when it ends well' },
  { area: 'local', key: 'visualex-dossier-last-read', kind: 'user', what: 'the last article read in each pratica, and how far into it (LC86)' },
  { area: 'local', key: 'visualex.atti.avviso-visto', kind: 'user', what: 'the notice before the first upload of a case file, seen (shown again after a sign-out)' },
  { area: 'local', key: 'visualex.merlt.consent', kind: 'user', what: 'legacy: the MERL-T consent level, no longer written' },
  { area: 'local', key: 'visualex.merlt.consent-snooze', kind: 'user', what: 'legacy: the old consent banner snoozed, no longer written' },
  { area: 'local', key: 'visualex.merlt.ask-teaser-dismissed', kind: 'user', what: 'legacy: the old teaser dismissed, no longer written' },
  // device
  { area: 'local', key: 'visualex-section', kind: 'device', what: 'the section last open' },
  { area: 'local', key: 'visualex-sidebar', kind: 'device', what: 'the sidebar width' },
  { area: 'local', key: 'lexcraft.scrivania.recenti', kind: 'device', what: 'the Scrivania\'s «Letto di recente» tab, Pila or Lista' },
  { area: 'local', key: 'lexcraft.online-sources-tile', kind: 'device', what: 'the app\'s «Fonti con LexCraft online» tile put away with «Non ora» (T201)' },
  { area: 'local', key: 'lexcraft-work-agenda-mode', kind: 'device', what: 'Work: the agenda shown as week or month' },
  { area: 'local', key: 'visualex_tour', kind: 'device', what: 'the guided tours already seen' },
  { area: 'local', key: 'visualex_last_seen_version', kind: 'device', what: 'the version whose notes were shown' },
  { area: 'session', key: 'visualex_version_last_check', kind: 'device', what: 'when the version was last checked, and the version number it answered' },
  { area: 'local', key: 'visualex-opus-today-grouping', kind: 'device', what: 'Opus: how «Oggi» is grouped' },
  { area: 'local', key: 'lexcraft:a-margine-chiuso', kind: 'device', what: '«A margine» closed by the reader (the bar\'s switch, ⌘.): a reading preference, no content' },
  { area: 'session', key: 'visualex:margin-voice:*', kind: 'device', what: 'which voices of «A margine» the reader opened or closed in this tab, beside the text and under it: a reading preference, no content' },
  { area: 'session', key: 'visualex-logo-*', kind: 'device', what: 'the logo\'s motions already played in this tab\'s session: the shell\'s sweep, the phone drawer\'s, the sign-in intro' },
  { area: 'session', key: 'visualex:find-window-place', kind: 'device', what: 'where the find window sits' },
  { area: 'session', key: 'visualex:find-window-scope', kind: 'device', what: 'what the find window searches' },
  { area: 'session', key: 'visualex:case-law-open:*', kind: 'device', what: 'whether case law is open, per tab' },
  { area: 'local', key: 'lexcraft.pratiche.vista', kind: 'device', what: 'the Pratiche view (cards or list) and its order' },
  { area: 'local', key: 'lexcraft.pratiche.ordine', kind: 'device', what: 'the order of the practices listed by deadline' },
  { area: 'local', key: 'merlt-grafo-column-width', kind: 'device', what: 'the graph column width' },
  { area: 'local', key: 'merlt-grafo-column-collapsed', kind: 'device', what: 'the graph column collapsed' },
  { area: 'local', key: 'merlt_qa_dev_mode', kind: 'device', what: 'the assistant developer view' },
];

const cleanups: Array<() => void> = [];

/** A reset of in-memory state (stores, caches) to run whenever a session ends. Returns its removal. */
export function onSessionEnd(cleanup: () => void): () => void {
  cleanups.push(cleanup);
  return () => {
    const index = cleanups.indexOf(cleanup);
    if (index !== -1) cleanups.splice(index, 1);
  };
}

function storageOf(area: StorageArea): Storage | null {
  try {
    return area === 'local' ? globalThis.localStorage : globalThis.sessionStorage;
  } catch {
    return null; // storage refused: nothing was kept there either
  }
}

const STORE_KEY = 'visualex-storage';
/** The fields of the store's persisted value that are only-copy work: the Corpus practices a browser kept, saved only
 *  until the LC60 riquadro is answered (`corpusPracticesPending`); parked work of before is still given back. */
export const PARKED_STORE_FIELDS = ['practices', 'activePracticeId'] as const;
const PARKED_PREFIX = 'visualex.parked.';
/** Parked work whose owner is unknown (a browser from before the owner mark): never given back automatically. */
export const UNKNOWN_OWNER = '_unknown';

export function parkedKey(owner: string): string {
  return `${PARKED_PREFIX}${owner}`;
}

/**
 * How long parked work waits for its person (G-678 §6 #15): it is in clear in this browser, under their id, so it
 * does not wait for ever. Thirty days after it was last parked it is deleted, given back to nobody.
 */
export const PARKED_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

interface Parked {
  store?: Record<string, unknown>;
  keys?: Record<string, string>;
  /** When it was last parked (ms). Parked work of before the date is stamped when first seen. */
  at?: number;
}

/** The person this page was opened by or signed in as. Another tab may mark the browser for someone else meanwhile. */
let pagePerson: string | null = null;

/** The person this page belongs to, while the browser is still marked as theirs; else null. */
export function pageOwner(): string | null {
  return pagePerson !== null && pagePerson === browserOwner() ? pagePerson : null;
}

/** Tests only: a page just loaded, before `/auth/me` answers. */
export function forgetPagePersonForTests(): void {
  pagePerson = null;
}

/** The person this browser is marked as, or null. */
export function browserOwner(): string | null {
  try {
    return storageOf('local')?.getItem(OWNER_KEY) ?? null;
  } catch {
    return null;
  }
}

/** Deletes parked work past `PARKED_LIFETIME_MS`, and dates what was parked before the date existed. */
function sweepParked(now = Date.now()): void {
  const local = storageOf('local');
  if (!local) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < local.length; i += 1) {
      const key = local.key(i);
      if (key?.startsWith(PARKED_PREFIX)) keys.push(key);
    }
    for (const key of keys) {
      const parked = readJson(local.getItem(key)) as Parked | null;
      if (!parked) {
        local.removeItem(key);
      } else if (typeof parked.at !== 'number') {
        local.setItem(key, JSON.stringify({ ...parked, at: now }));
      } else if (now - parked.at > PARKED_LIFETIME_MS) {
        local.removeItem(key);
      }
    }
  } catch (error) {
    console.error('[session] the parked work could not be swept', error);
  }
}

function readJson(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as unknown;
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function hasWork(value: unknown): boolean {
  return Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined;
}

/**
 * Moves the person's only-copy work out of the app's sight, under their id: the practices from the store's saved
 * value and every `only-copy` key. Work parked earlier for the same person is kept where nothing newer replaces it.
 */
function parkOnlyCopy(): void {
  const local = storageOf('local');
  if (!local) return;
  try {
    const owner = local.getItem(OWNER_KEY) ?? UNKNOWN_OWNER;
    const previous = (readJson(local.getItem(parkedKey(owner))) ?? {}) as Parked;
    const parked: Parked = { store: { ...(previous.store ?? {}) }, keys: { ...(previous.keys ?? {}) }, at: Date.now() };
    const saved = readJson(local.getItem(STORE_KEY));
    const state = (saved?.state ?? null) as Record<string, unknown> | null;
    let any = false;
    if (state && hasWork(state.practices)) {
      for (const field of PARKED_STORE_FIELDS) parked.store![field] = state[field] ?? null;
      any = true;
    }
    for (const entry of BROWSER_STORAGE) {
      if (entry.kind !== 'only-copy') continue;
      const value = storageOf(entry.area)?.getItem(entry.key);
      if (value !== null && value !== undefined) {
        parked.keys![`${entry.area}:${entry.key}`] = value;
        any = true;
      }
    }
    if (any || previous.store || previous.keys) local.setItem(parkedKey(owner), JSON.stringify(parked));
  } catch (error) {
    // Parking failed (a full store): nothing only-copy is removed below either.
    console.error('[session] the work could not be set aside', error);
    throw error;
  }
}

const restorers: Array<() => void> = [];

/** What reloads the app's state once parked work is given back (the store re-reads its saved value). */
export function onWorkRestored(restore: () => void): () => void {
  restorers.push(restore);
  return () => {
    const index = restorers.indexOf(restore);
    if (index !== -1) restorers.splice(index, 1);
  };
}

/** Gives the person back the work parked under their id, beside anything the browser holds now. */
function restoreParked(userId: string): void {
  const local = storageOf('local');
  if (!local) return;
  const parked = readJson(local.getItem(parkedKey(userId))) as Parked | null;
  if (!parked) return;
  if (typeof parked.at === 'number' && Date.now() - parked.at > PARKED_LIFETIME_MS) {
    try {
      local.removeItem(parkedKey(userId));
    } catch {
      // storage refused
    }
    return;
  }
  try {
    if (parked.store && hasWork(parked.store.practices)) {
      const saved = readJson(local.getItem(STORE_KEY)) ?? { state: {}, version: 1 };
      const state = { ...((saved.state as Record<string, unknown>) ?? {}) };
      const current = Array.isArray(state.practices) ? (state.practices as Array<{ id?: unknown }>) : [];
      const ids = new Set(current.map((p) => p?.id));
      const back = (parked.store.practices as Array<{ id?: unknown }>).filter((p) => !ids.has(p?.id));
      state.practices = [...current, ...back];
      if (!state.activePracticeId) state.activePracticeId = parked.store.activePracticeId ?? null;
      local.setItem(STORE_KEY, JSON.stringify({ ...saved, state }));
    }
    for (const [where, value] of Object.entries(parked.keys ?? {})) {
      const [area, ...rest] = where.split(':');
      const key = rest.join(':');
      const target = storageOf(area as StorageArea);
      if (target && target.getItem(key) === null) target.setItem(key, value);
    }
    local.removeItem(parkedKey(userId));
  } catch (error) {
    console.error('[session] the parked work could not be given back; it stays parked', error);
    return;
  }
  for (const restore of [...restorers]) {
    try {
      restore();
    } catch (error) {
      console.error('[session] reloading the given-back work failed', error);
    }
  }
}

function removeKinds(kinds: StorageKind[]): void {
  for (const entry of BROWSER_STORAGE) {
    if (!kinds.includes(entry.kind)) continue;
    try {
      storageOf(entry.area)?.removeItem(entry.key);
    } catch {
      // storage refused: nothing to remove
    }
  }
}

/**
 * Ends what this browser shows of the person: their only-copy work is parked under their id (never deleted), then
 * the in-memory state goes through the registered resets, and every `user` and `only-copy` key of both storages. The tokens are the caller's (`auth`): a different person signing in keeps the new ones.
 *
 * `handover`: another person is signing in on this browser. If the work cannot be parked (the storage is full), the
 * copies of server data go first to make room and parking is tried again; if it still fails, the work is removed
 * rather than shown to the next person (G-678 §6 #15). Without `handover` (a sign-out), work that cannot be parked
 * stays where it is, and the browser stays marked as its person's, so the next person's sign-in comes back here.
 * Never throws.
 */
export function forgetUserData({ handover = false }: { handover?: boolean } = {}): void {
  // The only copy of the person's work is set aside first; if that fails, nothing of it is touched (but see handover).
  let parked = true;
  try {
    parkOnlyCopy();
  } catch {
    parked = false;
  }
  if (!parked) {
    // Clear the caches in memory and the copies of server data only; the store and the only-copy keys stay.
    removeKinds(['user']);
    if (!handover) return;
    try {
      parkOnlyCopy();
      parked = true;
    } catch {
      console.error('[session] the work could not be set aside even with room made: removed, never handed to another account');
    }
  }
  pagePerson = null;
  for (const cleanup of [...cleanups]) {
    try {
      cleanup();
    } catch (error) {
      console.error('[session] a reset failed at the end of the session', error);
    }
  }
  removeKinds(['user', 'only-copy']);
  try {
    storageOf('local')?.removeItem(OWNER_KEY);
  } catch {
    // storage refused
  }
}

/**
 * Called once the signed-in person is known (sign-in, registration, start-up). A browser marked as someone else's
 * is emptied first (that person's only-copy work is parked under their id); then the browser is marked as this
 * person's, and any work parked under their id is given back.
 */
export function claimBrowserFor(userId: string, { signIn }: { signIn: boolean }): void {
  let owner: string | null = null;
  try {
    owner = storageOf('local')?.getItem(OWNER_KEY) ?? null;
  } catch {
    owner = null;
  }
  // An unmarked browser is adopted (a browser from before the mark, whose work would otherwise be hidden from its
  // own person; after a sign-out nothing is left to adopt). At a sign-in the copies of server data and the traces of
  // use go in any case, as before the mark (G-316): they are never anyone's only copy.
  sweepParked();
  if (owner !== null && owner !== userId) forgetUserData({ handover: true });
  else if (signIn) removeKinds(['user']);
  try {
    pagePerson = userId;
    storageOf('local')?.setItem(OWNER_KEY, userId);
  } catch {
    // storage refused: the next sign-in clears, as with no mark
  }
  restoreParked(userId);
}

/**
 * Another tab of this browser ended the session or signed in someone else (the owner or the token changed):
 * this tab reloads, so it never writes the previous person's data back into the storage the new one reads.
 */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.storageArea !== globalThis.localStorage) return;
    if (event.key === OWNER_KEY && event.oldValue !== null) window.location.reload();
  });
}
