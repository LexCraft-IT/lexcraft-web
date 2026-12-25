import { isRemovalPending } from '../../../store/deferredRemovals';
import type { OwnNote } from '../../../services/ownNotesService';

export const NOTES_UNREADABLE = 'Le tue note non si leggono in questo momento.';
export const ALL_NOTES = 'Tutte le tue note ed evidenziazioni';
/** The Cronologia with its «Note» filter on. */
export const ALL_NOTES_PATH = '/history?mostra=note';

/** «25 dic. 2026», in Rome's time. */
export function ownNoteDay(iso: string): string {
  const day = new Date(iso);
  if (Number.isNaN(day.getTime())) return '';
  const [d, m, y] = ['day', 'month', 'year'].map((part) => day.toLocaleDateString('it-IT', { [part]: part === 'month' ? 'short' : 'numeric', timeZone: 'Europe/Rome' }));
  return `${d} ${m}. ${y}`;
}

/** One removed whose «Annulla» is still on screen is not shown: the server has it until then. */
export const isNoteShown = (note: OwnNote): boolean =>
  !isRemovalPending(`${note.kind === 'note' ? 'annotation' : 'highlight'}:${note.id}`);

/** What a log says of a failed reading: its status, never the words. */
export const statusOf = (error: unknown): unknown => (error as { status?: unknown } | null)?.status ?? 'no answer';
