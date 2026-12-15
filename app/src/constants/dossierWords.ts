import type { Surface } from '../config/surfaces';

/** The words of one surface for the place a source is kept in, and for the commands that put it there. */
export interface DossierWords {
  /** The reading bar's and a decision's row's command: «Al dossier». */
  to: string;
  /** The bar's command said whole, for an article. */
  addArticle: string;
  /** The command of a row, and the title of the space that chooses where: «Aggiungi al dossier». */
  add: string;
  /** The table's command, which opens the choice: «Aggiungi a un dossier» (a command adds «…» to it). */
  addToOne: string;
  /** The choice's search field: «Cerca un dossier» (its hint adds «…»). */
  search: string;
  /** No such place yet, where one is only chosen. */
  none: string;
  /** No such place yet, where the first one can be made on the spot. */
  noneMakeFirst: string;
  /** None under the words typed. */
  noMatch: string;
  /** The command that makes a new one: «Crea nuovo dossier…». */
  createNew: string;
  /** The form's name: «Crea un dossier». */
  create: string;
  /** The new one's name field: its hint and its name. */
  nameHint: string;
  newName: string;
  /** A menu's entries for a new one: «Nuovo dossier…», and said whole «Aggiungi a un nuovo dossier…». */
  newOne: string;
  addToNew: string;
  /** Inside a sentence: «…non si può aggiungere a un dossier». */
  toOne: string;
  /** The mark of a row one place holds, or more: «Nel dossier «X»», «In 2 dossier». */
  heldInOne: (title: string) => string;
  heldInMany: (count: number) => string;
  /** What a command did: «Aggiunto al dossier», «Creato «X» con la voce», «Non riesco a creare il dossier. Riprova.». */
  added: string;
  createdWith: (title: string) => string;
  cannotCreate: string;
  /** The save of a table: the place by its name at the head of a line («Dossier «X»»), and after «Salvato…» («nel dossier «X»»). */
  named: (title: string) => string;
  inNamed: (title: string) => string;
  hasAll: (title: string) => string;
  cannotSave: string;
  /** The place inside a sentence, by its article and preposition: «il dossier», «del dossier», «nel dossier», «al dossier»,
   *  «dal dossier», «questo dossier», «un altro dossier»; the bare noun, its capital and its plural. */
  the: string;
  of: string;
  on: string;
  inThe: string;
  toThe: string;
  fromThe: string;
  this: string;
  another: string;
  noun: string;
  Noun: string;
  plural: string;
  /** The plural with its article, and the way back to the list: «i dossier», «Vai ai dossier». */
  theMany: string;
  goToList: string;
  /** The pronoun that stands for it: «esportarlo», «esportarla». */
  it: string;
  /** Agreement with its gender: «vuoto», «vuota». */
  empty: string;
  /** «Questo dossier non c’è o non è tuo.» */
  notThere: string;
  /** «il dossier «X» non c’è più» */
  gone: (title: string) => string;
}

/**
 * Where a source read on the page is kept, in the words of the surface that draws it (G-775; R5, G-812): on the web it
 * goes to a dossier di studio, in the app to a practice. The one place that writes the web's word: everywhere else
 * what a user reads says «pratica» (`pratiche.guard.test.ts`, which lets this file through and no other). Read with
 * `useDossierWords` (unknown, the web's way, as every word that differs between the two).
 */
export const DOSSIER_WORDS: Record<Surface, DossierWords> = {
  web: {
    to: 'Al dossier',
    addArticle: 'Aggiungi l’articolo a un dossier di studio',
    add: 'Aggiungi al dossier',
    addToOne: 'Aggiungi a un dossier',
    search: 'Cerca un dossier',
    none: 'Nessun dossier presente.',
    noneMakeFirst: 'Non hai ancora dossier: dai un nome al primo, lo creo e ci aggiungo questo testo.',
    noMatch: 'Nessun dossier corrisponde alla ricerca.',
    createNew: 'Crea nuovo dossier…',
    create: 'Crea un dossier',
    nameHint: 'Nome del dossier…',
    newName: 'Nome del nuovo dossier',
    newOne: 'Nuovo dossier…',
    addToNew: 'Aggiungi a un nuovo dossier…',
    toOne: 'a un dossier',
    heldInOne: (title) => `Nel dossier «${title}»`,
    heldInMany: (count) => `In ${count} dossier`,
    added: 'Aggiunto al dossier',
    createdWith: (title) => `Creato «${title}» con la voce`,
    cannotCreate: 'Non riesco a creare il dossier. Riprova.',
    named: (title) => `Dossier «${title}»`,
    inNamed: (title) => `nel dossier «${title}»`,
    hasAll: (title) => `Il dossier «${title}» ha già tutto`,
    cannotSave: 'Impossibile salvare come dossier: nessun elemento è stato salvato. Riprova.',
    the: 'il dossier', of: 'del dossier', on: 'sul dossier', inThe: 'nel dossier', toThe: 'al dossier', fromThe: 'dal dossier',
    this: 'questo dossier', another: 'un altro dossier', noun: 'dossier', Noun: 'Dossier', plural: 'dossier', theMany: 'i dossier', goToList: 'Vai ai dossier',
    it: 'lo', empty: 'Dossier vuoto', notThere: 'Questo dossier non c’è o non è tuo.',
    gone: (title) => `il dossier «${title}» non c’è più`,
  },
  app: {
    to: 'Alla pratica',
    addArticle: 'Aggiungi l’articolo a una pratica',
    add: 'Aggiungi alla pratica',
    addToOne: 'Aggiungi a una pratica',
    search: 'Cerca una pratica',
    none: 'Nessuna pratica presente.',
    noneMakeFirst: 'Non hai ancora pratiche: dai un nome alla prima, la creo e ci aggiungo questo testo.',
    noMatch: 'Nessuna pratica corrisponde alla ricerca.',
    createNew: 'Crea nuova pratica…',
    create: 'Crea una pratica',
    nameHint: 'Nome della pratica…',
    newName: 'Nome della nuova pratica',
    newOne: 'Nuova pratica…',
    addToNew: 'Aggiungi a una nuova pratica…',
    toOne: 'a una pratica',
    heldInOne: (title) => `Nella pratica «${title}»`,
    heldInMany: (count) => `In ${count} pratiche`,
    added: 'Aggiunto alla pratica',
    createdWith: (title) => `Creata «${title}» con la voce`,
    cannotCreate: 'Non riesco a creare la pratica. Riprova.',
    named: (title) => `Pratica «${title}»`,
    inNamed: (title) => `nella pratica «${title}»`,
    hasAll: (title) => `La pratica «${title}» ha già tutto`,
    cannotSave: 'Impossibile salvare come pratica: nessun elemento è stato salvato. Riprova.',
    the: 'la pratica', of: 'della pratica', on: 'sulla pratica', inThe: 'nella pratica', toThe: 'alla pratica', fromThe: 'dalla pratica',
    this: 'questa pratica', another: "un'altra pratica", noun: 'pratica', Noun: 'Pratica', plural: 'pratiche', theMany: 'le pratiche', goToList: 'Vai alle pratiche',
    it: 'la', empty: 'Pratica vuota', notThere: 'Questa pratica non c’è o non è tua.',
    gone: (title) => `la pratica «${title}» non c’è più`,
  },
};
