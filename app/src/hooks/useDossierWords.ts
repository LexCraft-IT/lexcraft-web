import { DOSSIER_WORDS, type DossierWords } from '../constants/dossierWords';
import { useSurface } from './useSurface';

/** The words of this surface for a dossier di studio (the web) or a practice (the app); unknown, the web's way. */
export function useDossierWords(): DossierWords {
  return DOSSIER_WORDS[useSurface() ?? 'web'];
}
