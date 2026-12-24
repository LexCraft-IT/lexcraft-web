/** What was written with AI: a card, which people validate, or a published dossier, which nobody validates. */
export type AiLabelKind = 'scheda' | 'dossier';

export const AI_LABEL: Record<AiLabelKind, string> = {
  scheda: 'Generata con l’IA',
  dossier: 'Generato con l’IA',
};

export const AI_LABEL_WHY: Record<AiLabelKind, string> = {
  scheda: 'Scritta con l’intelligenza artificiale e controllata sulle fonti. La validazione è di persone.',
  dossier: 'Scritto con l’intelligenza artificiale e controllato sulle fonti.',
};
