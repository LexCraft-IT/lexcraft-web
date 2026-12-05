/**
 * The essay of a simulation, kept in this browser only (the draft's choice: whether an essay ever reaches the server
 * is still to be decided). One simulation at a time per trace.
 */
export interface SimulationDraft {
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

const key = (traceId: string) => `visualex.studia.simulazione.${traceId}`;

const isDraft = (value: unknown): value is SimulationDraft => {
  const d = value as Partial<SimulationDraft> | null;
  return typeof d === 'object' && d !== null && typeof d.startedAt === 'number' && typeof d.durationSeconds === 'number' && typeof d.text === 'string';
};

export function loadDraft(traceId: string): SimulationDraft | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key(traceId)) ?? 'null');
    return isDraft(parsed) ? { ...parsed, savedAt: parsed.savedAt ?? null, deliveredAt: parsed.deliveredAt ?? null, deliveredBy: parsed.deliveredBy ?? null } : null;
  } catch {
    return null;
  }
}

/** False when the browser refuses the write (private mode, a full store): the page says so. */
export function saveDraft(traceId: string, draft: SimulationDraft): boolean {
  try {
    localStorage.setItem(key(traceId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(traceId: string): void {
  try {
    localStorage.removeItem(key(traceId));
  } catch {
    // Nothing to clear where nothing could be written.
  }
}
