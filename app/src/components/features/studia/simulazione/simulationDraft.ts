import type { Traccia } from '../../../../types/tracce';

/**
 * The essays of the written-test simulations, kept in this browser only: no essay is ever sent to LexCraft. One for
 * each trace, all under one key, which a session's end parks under its owner's id and gives back at their next sign-in
 * (`sessionEnd.ts`, `only-copy`), so the next person on this browser never sees them.
 */
export interface SimulationDraft {
  /** The trace as it was when the simulation began: the essay stays readable without the server. */
  trace: Traccia;
  /** When «Inizia» was pressed, epoch ms. */
  startedAt: number;
  /** The time given, in seconds. */
  durationSeconds: number;
  text: string;
  /** The last save, epoch ms. */
  savedAt: number | null;
  /** The hand-in, epoch ms: by the trainee or by the clock. */
  deliveredAt: number | null;
  /** Who handed it in. */
  deliveredBy: 'candidato' | 'tempo' | null;
}

const STORAGE_KEY = 'visualex.studia.simulazione';

const isDraft = (value: unknown): value is SimulationDraft => {
  const d = value as Partial<SimulationDraft> | null;
  return (
    typeof d === 'object' && d !== null && typeof d.startedAt === 'number' && typeof d.durationSeconds === 'number' && typeof d.text === 'string' &&
    typeof d.trace?.id === 'string' && typeof d.trace.testoTraccia === 'string' && typeof d.trace.origine === 'object' && typeof d.trace.condizioni === 'object'
  );
};

/** Every entry as it is stored, the ones this version cannot read too: a write must not lose them. */
function readAll(): Record<string, unknown> {
  const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
}

/** False when the browser refuses the write (private mode, a full store): the page says so. */
export function saveDraft(draft: SimulationDraft): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readAll(), [draft.trace.id]: draft }));
    return true;
  } catch {
    return false;
  }
}

/** The essay on a trace. One whose time ran out while its page was closed is handed in at that time. */
export function loadDraft(traceId: string): SimulationDraft | null {
  let draft: unknown;
  try {
    draft = readAll()[traceId];
  } catch {
    return null;
  }
  if (!isDraft(draft)) return null;
  const known: SimulationDraft = { ...draft, savedAt: draft.savedAt ?? null, deliveredAt: draft.deliveredAt ?? null, deliveredBy: draft.deliveredBy ?? null };
  const end = known.startedAt + known.durationSeconds * 1000;
  if (known.deliveredAt !== null || Date.now() < end) return known;
  const delivered: SimulationDraft = { ...known, deliveredAt: end, deliveredBy: 'tempo' };
  saveDraft(delivered);
  return delivered;
}

/** Every essay kept in this browser, the latest begun first (the web bar's «Simulazioni d'esame», T200). */
export function listDrafts(): SimulationDraft[] {
  let ids: string[];
  try {
    ids = Object.keys(readAll());
  } catch {
    return [];
  }
  return ids.flatMap((id) => loadDraft(id) ?? []).sort((a, b) => b.startedAt - a.startedAt);
}

/** Deletes the essay on a trace from this browser. False when the browser refuses: it is still there. */
export function clearDraft(traceId: string): boolean {
  try {
    const rest = readAll();
    delete rest[traceId];
    if (Object.keys(rest).length === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
    return true;
  } catch {
    return false;
  }
}
