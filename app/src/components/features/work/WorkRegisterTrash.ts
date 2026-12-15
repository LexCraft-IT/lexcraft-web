import { showUndoToast } from '../../../hooks/useUndoableAction';
import type { WorkTrashed } from '../../../types/work';
import { plannerStore } from '../planner/plannerStore';
import { workFailure } from './WorkRegisterRead';
import { workChanged } from './workStore';

/**
 * After a row went to the trash: «Annulla» for ten seconds restores it with the version the server gave back. The
 * toast says a fixed text, never a title or a name (a row may be a client's); a refused restore says the server's words.
 */
export function offerUndo(trashed: WorkTrashed, restore: (trashed: WorkTrashed) => Promise<unknown>, message: string): void {
  void showUndoToast({
    action: () => trashed,
    undo: async (t) => {
      try {
        await restore(t);
      } catch (error) {
        plannerStore.getState().notify(workFailure(error, 'Non riesco a ripristinare. Riprova.'), 'error');
        throw error;
      } finally {
        workChanged();
      }
    },
    message,
  });
}
