import type { WorkListName } from '../../../types/work';

/**
 * What a field suggests while the firm's own list is empty (memo of 12 December, point 10: a new file offered no type of
 * proceeding to choose from). Suggestions only, never saved: the firm's list, once it has a value (Impostazioni › Work ›
 * Elenchi), takes their place. The common Italian ones, civil first.
 */
export const LIST_DEFAULTS: Partial<Record<WorkListName, readonly string[]>> = {
  proceeding_types: [
    'Cognizione ordinaria',
    'Procedimento semplificato di cognizione',
    'Ricorso per decreto ingiuntivo',
    'Opposizione a decreto ingiuntivo',
    'Procedimento cautelare',
    'Accertamento tecnico preventivo',
    'Controversia di lavoro',
    'Convalida di sfratto',
    'Procedimento in materia di persone, minorenni e famiglie',
    'Appello civile',
    'Ricorso per cassazione',
    'Esecuzione mobiliare',
    'Esecuzione immobiliare',
    'Espropriazione presso terzi',
    "Opposizione all'esecuzione",
    'Opposizione agli atti esecutivi',
    'Liquidazione giudiziale',
    'Ricorso al TAR',
    'Appello al Consiglio di Stato',
    'Ricorso alla Corte di giustizia tributaria',
    'Procedimento penale',
    'Mediazione',
    'Negoziazione assistita',
    'Stragiudiziale',
  ],
  client_roles: [
    'Attore',
    'Convenuto',
    'Ricorrente',
    'Resistente',
    'Appellante',
    'Appellato',
    'Opponente',
    'Opposto',
    'Creditore procedente',
    'Debitore esecutato',
    'Terzo chiamato',
    'Interveniente',
    'Controricorrente',
    'Controinteressato',
    'Reclamante',
    'Reclamato',
    'Creditore intervenuto',
    'Terzo pignorato',
    'Persona offesa',
    'Parte civile',
    'Indagato',
    'Imputato',
  ],
};
