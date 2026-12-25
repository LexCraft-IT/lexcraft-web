import { useCallback } from 'react';
import { useSearchActions } from '../../../hooks/useSearchActions';
import type { OwnNote } from '../../../services/ownNotesService';
import { appStore } from '../../../store/useAppStore';
import { askNote } from '../../../utils/askedNote';
import { buildItemKey } from '../../../utils/normaKeys';
import { readOwnNoteTarget } from '../../../utils/ownNoteTarget';
import { practiceArticleKey } from '../../../utils/practice';
import { parseWireNormaKey } from '../../../utils/storeApiMappers';

/** The article's row on the table on screen, its text in force: shown at once, with no new search to move the page after. */
function revealOnTable(itemKey: string): boolean {
  const { practices, activePracticeId, revealPracticeRow } = appStore.getState();
  const practice = practices.find((p) => p.id === activePracticeId);
  for (const act of practice?.acts ?? []) {
    const held = act.articles.find(({ norma_data: norma, versionInfo }) => buildItemKey(norma) === itemKey
      && !versionInfo?.isHistorical && !norma.data_versione && (norma.versione ?? 'vigente') === 'vigente');
    if (practice && held) return revealPracticeRow(practice.id, act.id, practiceArticleKey(held));
  }
  return false;
}

/**
 * Opens the article or the decision a note is on, and leaves the note for the reader that opens to bring in view
 * (`useAskedNote`). Nothing for a key that names no act this app knows: its row is not a button.
 */
export function useOpenOwnNote(): (note: OwnNote) => void {
  const { search, openDecision, goToSearch } = useSearchActions();
  return useCallback((note: OwnNote) => {
    const target = readOwnNoteTarget(note.normaKey);
    if (target.kind === 'unknown') return;
    askNote(note.kind, note.id, note.normaKey);
    void appStore.getState().bringOwnNote(note.kind, note.normaKey, note.id);
    if (target.kind === 'decision') openDecision(target.identity);
    else if (revealOnTable(parseWireNormaKey(note.normaKey).normaKey)) goToSearch();
    // As a typed search: the act's own text is asked as such, and is not switched to an annex.
    else search(target.params);
  }, [search, openDecision, goToSearch]);
}
