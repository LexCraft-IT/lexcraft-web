import { WorkConflictError } from '../../../../services/workService';
import type { ImpegnoKind, WorkArea } from '../../../../types/work';

/** What an impegno is called on screen, one word each (the segments of «Nuovo impegno»). */
export const IMPEGNO_KIND_LABEL: Record<ImpegnoKind, string> = {
  task: 'Compito',
  hearing: 'Udienza',
  deadline: 'Termine',
  check: 'Verifica',
};

export const IMPEGNO_KINDS: ImpegnoKind[] = ['task', 'hearing', 'deadline', 'check'];

/**
 * What a refused write of an impegno says. The server's words are Italian and never repeat a title, so they are shown as
 * they come; a stale version (somebody else saved first) says to look again, since the screen reads again by itself.
 * The 409 on the date of a hearing, term or check has no stable name in the core yet, so it is not recognised here by its
 * words: the server's own sentence («la data è quella dell'evento: cambiarla nell'evento») is what is shown.
 */
export function impegnoFailure(error: unknown, fallback: string): string {
  if (error instanceof WorkConflictError) {
    return error.stale ? 'L’impegno è stato modificato altrove: l’ho ricaricato, controlla e riprova.' : error.message;
  }
  const failure = error as { status?: number; message?: unknown } | null;
  if (failure?.status !== undefined && failure.status >= 400 && failure.status < 500 && typeof failure.message === 'string' && failure.message.trim()) {
    return failure.message;
  }
  return fallback;
}

/** Where an impegno goes: the three choices of the row at the top of the form (area, practice, proceeding). */
export interface ImpegnoWhere {
  area: WorkArea | '';
  /** A practice's Work code. */
  practice: string;
  /** A proceeding's code; '' with a single proceeding, which is the one chosen. */
  proceeding: string;
}

export const NOWHERE: ImpegnoWhere = { area: '', practice: '', proceeding: '' };
