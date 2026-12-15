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
  /** Whole phrases of the dossiers' list, trash, import and publication, where the gender reaches past one word. */
  Plural: string;
  fromRecent: string;
  updatedOne: string;
  importOne: string;
  newTitle: string;
  onMany: string;
  inMany: string;
  ofMany: string;
  noneYet: string;
  noneCreated: string;
  yoursHere: string;
  createFirst: string;
  createYourFirst: string;
  openIt: string;
  editIt: string;
  /** A dossier di studio's kind, as a card and an empty list name it: «Dossier di studio», «Nessun dossier di studio». */
  studyKind: string;
  noneOfStudy: string;
  /** Its participle: «creato», «creata». */
  created: string;
  chosenGone: string;
  goneChoose: string;
  restoreIn: string;
  chooseOne: string;
  yourMany: string;
  sharedWithYou: string;
  notImported: string;
  importing: string;
  cannotImport: string;
  sameOne: string;
  publishWhat: string;
  publishNotes: string;
  publishFacts: string;
  publishWithdraw: string;
  publishName: string;
  publishThis: string;
  trashLine: string;
  trashEmpty: string;
  notesPlaceholder: string;
  /** «1 dossier aperto», «3 pratiche aperte». */
  openCount: (n: number) => string;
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
    Plural: 'Dossier',
    fromRecent: 'dal più recente',
    updatedOne: 'Dossier aggiornato',
    importOne: 'Importa un dossier',
    newTitle: 'Nuovo dossier',
    onMany: 'sui dossier',
    inMany: 'nei dossier',
    ofMany: 'dei dossier',
    noneYet: 'Nessun dossier, per ora',
    noneCreated: 'Nessun dossier creato',
    yoursHere: 'Qui compariranno i tuoi dossier.',
    createFirst: 'Crea il primo dossier',
    createYourFirst: 'Crea il tuo primo dossier',
    openIt: 'Apri il dossier',
    editIt: 'Modifica dossier',
    studyKind: 'Dossier di studio',
    noneOfStudy: 'Nessun dossier di studio',
    created: 'creato',
    chosenGone: 'Il dossier scelto non esiste più: scegline un altro.',
    goneChoose: 'Il dossier non esiste più: scegli dove ripristinare.',
    restoreIn: 'Dossier in cui ripristinare',
    chooseOne: 'Scegli un dossier…',
    yourMany: 'i tuoi dossier',
    sharedWithYou: 'Qualcuno ha condiviso un dossier con te',
    notImported: 'Dossier non importato.',
    importing: 'Importo il dossier',
    cannotImport: 'Impossibile importare il dossier: errore server',
    sameOne: 'nello stesso dossier',
    publishWhat: 'Si pubblicano le fonti del dossier, non i suoi atti né le istruzioni per Claude; delle note e delle evidenziazioni, solo quelle che spunti qui sopra.',
    publishNotes: 'Le note appartengono all’articolo, non al dossier: controlla anche quelle scritte per altri dossier.',
    publishFacts: 'Non pubblicare dati personali dei clienti o di altre persone, né fatti di un dossier che le rendano riconoscibili.',
    publishWithdraw: 'Se ritiri il dossier, chi l’ha già scaricato ne conserva la copia.',
    publishName: 'È il nome che vedranno gli altri: non usare il nome di un dossier o di un cliente.',
    publishThis: 'Stai per rendere pubblico questo dossier.',
    trashLine: 'Ciò che un’applicazione collegata ha eliminato resta qui 30 giorni, come ciò che elimini tu: i dossier, le voci che togli da un dossier, le schede di studio.',
    trashEmpty: 'Nessun elemento eliminato da un’applicazione collegata, nessun dossier, voce o scheda di studio eliminati da te.',
    notesPlaceholder: 'Scrivi un appunto, una riflessione o un promemoria da allegare al dossier…',
    openCount: (n) => `${n} ${n === 1 ? 'dossier aperto' : 'dossier aperti'}`,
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
    Plural: 'Pratiche',
    fromRecent: 'dalla più recente',
    updatedOne: 'Pratica aggiornata',
    importOne: 'Importa una pratica',
    newTitle: 'Nuova pratica',
    onMany: 'sulle pratiche',
    inMany: 'nelle pratiche',
    ofMany: 'delle pratiche',
    noneYet: 'Nessuna pratica, per ora',
    noneCreated: 'Nessuna pratica creata',
    yoursHere: 'Qui compariranno le tue pratiche.',
    createFirst: 'Crea la prima pratica',
    createYourFirst: 'Crea la tua prima pratica',
    openIt: 'Apri la pratica',
    editIt: 'Modifica pratica',
    studyKind: 'Pratica di studio',
    noneOfStudy: 'Nessuna pratica di studio',
    created: 'creata',
    chosenGone: 'La pratica scelta non esiste più: scegline un’altra.',
    goneChoose: 'La pratica non esiste più: scegli dove ripristinare.',
    restoreIn: 'Pratica in cui ripristinare',
    chooseOne: 'Scegli una pratica…',
    yourMany: 'le tue pratiche',
    sharedWithYou: 'Qualcuno ha condiviso una pratica con te',
    notImported: 'Pratica non importata.',
    importing: 'Importo la pratica',
    cannotImport: 'Impossibile importare la pratica: errore server',
    sameOne: 'nella stessa pratica',
    publishWhat: 'Si pubblicano le fonti della pratica, non i suoi atti né le istruzioni per Claude; delle note e delle evidenziazioni, solo quelle che spunti qui sopra.',
    publishNotes: 'Le note appartengono all’articolo, non alla pratica: controlla anche quelle scritte per altre pratiche.',
    publishFacts: 'Non pubblicare dati personali dei clienti o di altre persone, né fatti di una pratica che le rendano riconoscibili.',
    publishWithdraw: 'Se ritiri la pratica, chi l’ha già scaricata ne conserva la copia.',
    publishName: 'È il nome che vedranno gli altri: non usare il nome di una pratica o di un cliente.',
    publishThis: 'Stai per rendere pubblica questa pratica.',
    trashLine: 'Ciò che un’applicazione collegata ha eliminato resta qui 30 giorni, come ciò che elimini tu: le pratiche, le voci che togli da una pratica, le schede di studio.',
    trashEmpty: 'Nessun elemento eliminato da un’applicazione collegata, nessuna pratica, voce o scheda di studio eliminati da te.',
    notesPlaceholder: 'Scrivi un appunto, una riflessione o un promemoria da allegare alla pratica…',
    openCount: (n) => `${n} ${n === 1 ? 'pratica aperta' : 'pratiche aperte'}`,
  },
};
