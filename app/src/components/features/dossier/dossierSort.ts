import type { Dossier } from '../../../types';

export type SortKey = 'updated' | 'name' | 'created' | 'items';
export type SortDir = 'asc' | 'desc';
export type ListMode = 'schede' | 'lista';

export const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: 'updated', label: 'Più recenti' },
  { id: 'name', label: 'Nome A–Z' },
  { id: 'created', label: 'Creazione' },
  { id: 'items', label: 'Elementi' },
];

/** The way each order reads first: newest and largest on top, names from A. */
export const DEFAULT_DIR: Record<SortKey, SortDir> = { updated: 'desc', name: 'asc', created: 'desc', items: 'desc' };

const time = (value: string | undefined): number | null => {
  const t = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(t) ? null : t;
};

/** The latest of its creation and the last item added; the API has no «updatedAt» for a pratica. */
export function lastTouched(d: Dossier): number | null {
  const stamps = [time(d.createdAt), ...d.items.map((i) => time(i.addedAt))].filter((t): t is number => t !== null);
  return stamps.length ? Math.max(...stamps) : null;
}

function valueOf(d: Dossier, key: SortKey): number | string | null {
  switch (key) {
    case 'name': return d.title;
    case 'items': return d.items.length;
    case 'created': return time(d.createdAt);
    default: return lastTouched(d);
  }
}

/**
 * Pinned first, as before; then the chosen order, a missing value last in either direction. `pinnedFirst: false` for
 * a list whose rows do not show the pin (the practices by deadline): there the order is only the one chosen.
 */
export function sortDossiers(list: Dossier[], key: SortKey, dir: SortDir, pinnedFirst = true): Dossier[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    if (pinnedFirst && !!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1;
    const x = valueOf(a, key);
    const y = valueOf(b, key);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    const cmp = typeof x === 'string' ? x.localeCompare(y as string, 'it') : x - (y as number);
    return cmp * sign;
  });
}

const STORAGE_KEY = 'lexcraft.pratiche.vista';
export interface ListPrefs { mode: ListMode; sort: SortKey; dir: SortDir }
const FALLBACK: ListPrefs = { mode: 'schede', sort: 'updated', dir: 'desc' };

export function readListPrefs(): ListPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!raw) return FALLBACK;
    return {
      mode: raw.mode === 'lista' ? 'lista' : 'schede',
      sort: SORT_OPTIONS.some((o) => o.id === raw.sort) ? raw.sort : FALLBACK.sort,
      dir: raw.dir === 'asc' ? 'asc' : 'desc',
    };
  } catch {
    return FALLBACK;
  }
}

export function writeListPrefs(prefs: ListPrefs): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch { /* storage blocked: the choice lasts the visit */ }
}

/** The orders of the list by deadline (R8, G-815): what expires first, the last touched, the name. */
export type PracticeOrder = 'due' | 'updated' | 'name';
export const PRACTICE_ORDERS: { id: PracticeOrder; label: string }[] = [
  { id: 'due', label: 'Per scadenza' },
  { id: 'updated', label: 'Più recenti' },
  { id: 'name', label: 'Nome' },
];

/**
 * First those to point out (`alertOf`: a term already past, an open event with no date), then the others by the day each
 * waits for, the earliest first; then those that wait for nothing, by name; the closed ones last. Among the alerts too the
 * earliest day comes first, and one with no day at all (it has only events with no date) after those that have one. No
 * «pinned first» here: the day is the order.
 */
export function sortByDue(list: Dossier[], dueOf: (d: Dossier) => string | null, closed: (d: Dossier) => boolean, alertOf: (d: Dossier) => boolean = () => false): Dossier[] {
  const rank = (d: Dossier) => (closed(d) ? 3 : alertOf(d) ? 0 : dueOf(d) === null ? 2 : 1);
  return [...list].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    const x = dueOf(a);
    const y = dueOf(b);
    if (rank(a) <= 1 && x !== y) {
      if (x === null || y === null) return x === null ? 1 : -1;
      return x < y ? -1 : 1;
    }
    return a.title.localeCompare(b.title, 'it');
  });
}

const ORDER_KEY = 'lexcraft.pratiche.ordine';

export function readPracticeOrder(): PracticeOrder {
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    return PRACTICE_ORDERS.some((o) => o.id === raw) ? (raw as PracticeOrder) : 'due';
  } catch {
    return 'due';
  }
}

export function writePracticeOrder(order: PracticeOrder): void {
  try { localStorage.setItem(ORDER_KEY, order); } catch { /* storage blocked: the choice lasts the visit */ }
}
