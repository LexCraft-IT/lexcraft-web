import { useCallback, useEffect, useState } from 'react';
import { isAuthenticated } from '../../../services/authService';
import { NOTE_WORDS_MAX, searchOwnNotes, type OwnNote } from '../../../services/ownNotesService';
import { isNoteShown, statusOf } from './ownNoteWords';

/** The pause after the last key before ⌘K looks in the reader's notes. */
export const OWN_NOTES_DELAY_MS = 300;
/** ⌘K shows three at most. */
const ROWS = 3;
/** Under these letters nearly every note would answer. */
const LEAST = 3;

export interface OwnNotesFor { answer: OwnNote[] | 'error'; retry: () => void }

/**
 * The reader's notes that hold the words typed in ⌘K: null while there is nothing to show for the words as they are
 * now. Asked of LexCraft's server alone, once the words have stood still; an answer that comes after they changed is
 * dropped. The words never reach the console.
 */
export function useOwnNotesFor(typed: string | null): OwnNotesFor | null {
  const trimmed = typed?.trim() ?? '';
  const words = trimmed.length >= LEAST && trimmed.length <= NOTE_WORDS_MAX ? trimmed : null;
  const [attempt, setAttempt] = useState(0);
  const [found, setFound] = useState<{ words: string; answer: OwnNote[] | 'error' } | null>(null);

  useEffect(() => {
    if (!words || !isAuthenticated()) return undefined;
    let live = true;
    // The words change: the server stops looking for the old ones.
    const left = new AbortController();
    const timer = setTimeout(() => {
      searchOwnNotes({ words, limit: ROWS, signal: left.signal }).then(
        ({ items }) => { if (live) setFound({ words, answer: items }); },
        (error: unknown) => {
          if (!live) return;
          console.error('[own notes] reading failed', { status: statusOf(error) });
          setFound({ words, answer: 'error' });
        },
      );
    }, OWN_NOTES_DELAY_MS);
    return () => {
      live = false;
      left.abort();
      clearTimeout(timer);
    };
  }, [words, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  if (!found || found.words !== words) return null;
  return { answer: found.answer === 'error' ? 'error' : found.answer.filter(isNoteShown), retry };
}
