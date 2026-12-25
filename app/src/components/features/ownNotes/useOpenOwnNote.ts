import { useCallback } from 'react';
import { useSearchActions } from '../../../hooks/useSearchActions';
import type { OwnNote } from '../../../services/ownNotesService';
import { appStore } from '../../../store/useAppStore';
import { askNote } from '../../../utils/askedNote';
import { readOwnNoteTarget } from '../../../utils/ownNoteTarget';

/**
 * Opens the article or the decision a note is on, and leaves the note for the reader that opens to bring in view
 * (`useAskedNote`). Nothing for a key that names no act this app knows: its row is not a button.
 */
export function useOpenOwnNote(): (note: OwnNote) => void {
  const { trigger, openDecision } = useSearchActions();
  return useCallback((note: OwnNote) => {
    const target = readOwnNoteTarget(note.normaKey);
    if (target.kind === 'unknown') return;
    askNote(note.kind, note.id);
    void appStore.getState().bringOwnNote(note.kind, note.normaKey, note.id);
    if (target.kind === 'decision') openDecision(target.identity);
    else trigger(target.params);
  }, [trigger, openDecision]);
}
