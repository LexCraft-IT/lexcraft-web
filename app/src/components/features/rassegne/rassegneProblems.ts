import type { SourceProblem } from '../../../utils/sourceProblem';

/**
 * The Massimario's store is not built on this installation (`volumi: 0`): not a failure, an empty archive (T172).
 * Said the same way on the Scrivania's block, the page «Rassegne» and its view «Volumi».
 */
export const RASSEGNE_NOT_LOADED: SourceProblem = {
  kind: 'empty',
  title: 'Rassegne non ancora caricate',
  reason: 'Questa installazione non ha ancora l’archivio delle rassegne del Massimario. Norme e sentenze si cercano come sempre, dalla ricerca.',
  retry: false,
};
