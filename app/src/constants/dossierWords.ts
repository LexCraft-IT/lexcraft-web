import type { Surface } from '../config/surfaces';

/**
 * Where a source read on the page is kept, in the words of the surface that draws it (G-775; R5, G-812): on the web it
 * goes to a dossier di studio, in the app to a practice. The one place that writes the web's word: everywhere else
 * what a user reads says «pratica» (`pratiche.guard.test.ts`, which lets this file through and no other).
 */
export const DOSSIER_WORDS: Record<Surface, { to: string; addArticle: string }> = {
  web: { to: 'Al dossier', addArticle: 'Aggiungi l’articolo a un dossier di studio' },
  app: { to: 'Alla pratica', addArticle: 'Aggiungi l’articolo a una pratica' },
};
