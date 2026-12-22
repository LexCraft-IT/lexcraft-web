import type { ClaimStatus, EventChannel, EventMode, EventStatus, EventType, PracticeStatus, ProceedingStatus, QuoteDocumentStatus, QuoteStatus, WorkArea, WorkListName } from '../../../types/work';

/** The words of the closed lists, in Italian: one place, so every view says «Depositato» the same way. */
/** One vocabulary with «Nuovo impegno» (W5, `IMPEGNO_KIND_LABEL`): it said «Scadenza» and «Monitoraggio» for the same things. */
export const EVENT_TYPE_LABEL: Record<EventType, string> = { hearing: 'Udienza', deadline: 'Termine', check: 'Verifica' };

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  to_do: 'Da fare',
  draft: 'Bozza',
  done: 'Fatto',
  filed: 'Depositato',
  accepted: 'Accettato',
  held: 'Tenuta',
  postponed: 'Rinviata',
  not_due: 'Non dovuto',
};

export const EVENT_MODE_LABEL: Record<EventMode, string> = { in_person: 'In presenza', written: 'Trattazione scritta', remote: 'Da remoto' };
export const EVENT_CHANNEL_LABEL: Record<EventChannel, string> = { telematic: 'Telematico', pec: 'PEC', unep: 'Notifica UNEP', other: 'Altro' };

export const PRACTICE_STATUS_LABEL: Record<PracticeStatus, string> = {
  active: 'Attiva',
  in_decision: 'In decisione',
  waiting: 'In attesa',
  suspended: 'Sospesa',
  closed: 'Chiusa',
};
export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = { to_do: 'Da fare', sent: 'Inviato', accepted: 'Accettato', rejected: 'Rifiutato', not_needed: 'Non necessario' };
/** A quote document's own states: the practice's, without «Non necessario». */
export const QUOTE_DOCUMENT_STATUS_LABEL: Record<QuoteDocumentStatus, string> = { to_do: 'Da fare', sent: 'Inviato', accepted: 'Accettato', rejected: 'Rifiutato' };

/** The claim's state in an insolvency proceeding («Stato della domanda»). */
export const CLAIM_STATUS_LABEL: Record<ClaimStatus, string> = {
  to_file: 'Da depositare',
  filed: 'Depositata',
  late_to_file: 'Tardiva da depositare',
  late_filed: 'Tardiva depositata',
  admitted: 'Ammessa',
  partly_admitted: 'Ammessa in parte',
  excluded: 'Esclusa',
  closed: 'Chiuso',
};
export const PROCEEDING_STATUS_LABEL: Record<ProceedingStatus, string> = { open: 'Aperto', closed: 'Chiuso' };

export const AREA_LABEL: Record<WorkArea, string> = {
  judicial: 'Giudiziale',
  out_of_court: 'Stragiudiziale',
  enforcement: 'Esecuzione',
  insolvency: 'Procedure concorsuali',
};

export const LIST_LABEL: Record<WorkListName, string> = {
  courts: 'Uffici giudiziari',
  proceeding_types: 'Tipi di procedimento',
  rites: 'Riti',
  client_roles: 'Ruoli del cliente',
  hearing_modes: 'Modalità di udienza',
};

/** The Work views' addresses: the one list, for the tabs, the links and the guards. */
export const WORK_PATH = {
  quadro: '/work/quadro',
  register: '/work/registro',
  /** The Agenda's week: tasks and events, `/work/prossimi` (it was `/work/agenda`, its old address leads here). */
  agenda: '/work/prossimi',
  month: '/work/mese',
  acts: '/work/depositi',
  /** The address book of the subjects. */
  rubrica: '/work/rubrica',
  /** Time, fees, documents and collections in one window (T169): its tabs are `?scheda=`. */
  accounts: '/work/contabilita',
  /** «Avvisi» are the band at the top of the Agenda; this opens the whole list under it. */
  alarms: '/work/scadenziario?avvisi=tutti',
  /** Rules and lists are Impostazioni's «Work» part (it was a tab of Work: `/work/impostazioni` redirects here). */
  settings: '/impostazioni#work-regole',
  practice: (code: string) => `/work/registro/${encodeURIComponent(code)}`,
  /** The practice's page is its dossier's: `vista` is the tab (a section of Work, or «compiti»), «Quadro» by default. */
  practiceInDossier: (dossierId: string, vista = 'quadro') => `/pratiche?dossier=${encodeURIComponent(dossierId)}&vista=${vista}`,
  /** The Agenda filtered on a member of the firm, by id. */
  person: (memberId: string) => `/work/prossimi?persona=${encodeURIComponent(memberId)}`,
  area: (area: WorkArea) => `/work/prossimi?area=${area}`,
} as const;

/**
 * The tabs Work adds to its dossier's page (`?vista=`), the practice's own sections. R9 (G-816) and G-792: a practice
 * has seven tabs in the order of the work — «Quadro», «Procedimenti», «Atti», «Documenti», «Fonti», «Diario»,
 * «Contabilità» —, four of them Work's (here) and three the dossier's («Atti», «Fonti», and its chronology, which with
 * a practice is «Diario»). «Atti» and «Documenti» stay two (Guglielmo, 14 Dec 2026: «Atti sono il prodotto, documenti
 * sono il materiale»). What was a tab and is one no longer lives inside another: the dossier's «Compiti» and the
 * practice's «Parti» in «Quadro», the diary in «Diario» (W2: nothing twice on screen); their old addresses still lead
 * there (`WORK_SECTION_MOVED`, `WORK_FOLDED_VIEWS`).
 */
export const WORK_SECTIONS = [
  { id: 'quadro', label: 'Quadro' },
  { id: 'procedimenti', label: 'Procedimenti' },
  // The practice's documents: the material (the acts, the product, are the dossier's own tab).
  { id: 'documenti', label: 'Documenti' },
  // «Tempo e spese» and «Addebiti e incassi» are one tab since T169: the practice's accounts in one place.
  { id: 'contabilita', label: 'Contabilità' },
] as const;
export type WorkSection = (typeof WORK_SECTIONS)[number]['id'];

/**
 * The old `?vista=` of the tabs another took in: «Tempo e spese» and «Addebiti e incassi» are «Contabilità» (T169),
 * «Parti» is in «Quadro» (R9). An address kept from before still opens where they are.
 */
const WORK_SECTION_MOVED: Record<string, WorkSection> = { tempo: 'contabilita', addebiti: 'contabilita', parti: 'quadro' };

/** The section of Work a `?vista=` names, the moved ones included; null when it names none. */
export function workSectionOf(vista: string | null): WorkSection | null {
  if (!vista) return null;
  return WORK_SECTIONS.find((section) => section.id === vista)?.id ?? WORK_SECTION_MOVED[vista] ?? null;
}

/** The dossier's views that live inside another where it has a practice (W2): an old `?vista=` lands where they are. */
export const WORK_FOLDED_VIEWS = { compiti: 'quadro', diario: 'cronologia' } as const;
