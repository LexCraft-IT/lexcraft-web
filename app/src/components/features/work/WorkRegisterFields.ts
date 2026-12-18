import type { RecordField } from './WorkRegisterRecord';
import {
  CLAIM_STATUS_LABEL, EVENT_CHANNEL_LABEL, EVENT_MODE_LABEL, PRACTICE_STATUS_LABEL, PROCEEDING_STATUS_LABEL, QUOTE_STATUS_LABEL,
} from './workLabels';

/**
 * The fields of the three levels, in the order a lawyer fills them first. Keys are the server's (`types/work.ts`). The
 * client, the counterparty, its lawyer and the judge are parties now (the practice's «Soggetti»), never text here.
 */

export const PRACTICE_FIELDS: RecordField[] = [
  { key: 'responsibleMemberId', memberOf: 'responsible', label: 'Responsabile', kind: 'member' },
  { key: 'collaboratorMemberId', memberOf: 'collaborator', label: 'Collaboratore', kind: 'member' },
  { key: 'status', label: 'Stato', kind: 'select', options: PRACTICE_STATUS_LABEL, nullable: false },
  { key: 'quoteStatus', label: 'Preventivo', kind: 'select', options: QUOTE_STATUS_LABEL },
  { key: 'quoteAmountCents', label: 'Importo del preventivo (€)', kind: 'cents' },
  { key: 'hourlyRateCents', label: 'Tariffa oraria (€)', kind: 'cents', help: 'Vale per le voci di tempo senza una tariffa propria, prima di quella della persona.' },
  { key: 'billingMode', label: 'Come si fattura', kind: 'select', options: { hourly: 'A ore', flat: 'A forfait', per_act: 'Per atto o per fase' }, help: 'Vuoto: come lo studio fattura di solito.' },
  { key: 'outcome', label: 'Esito', kind: 'area' },
  { key: 'notes', label: 'Note', kind: 'area' },
  { key: 'insolvencyProcedure', label: 'Procedura concorsuale', kind: 'bool' },
];

export const PROCEEDING_FIELDS: RecordField[] = [
  { key: 'type', label: 'Tipo', kind: 'text', list: 'proceeding_types' },
  { key: 'court', label: 'Ufficio giudiziario', kind: 'text', list: 'courts' },
  { key: 'docketNumber', label: 'R.G.', kind: 'text' },
  { key: 'clientRole', label: 'Ruolo del cliente', kind: 'text', list: 'client_roles' },
  { key: 'rite', label: 'Rito', kind: 'text', list: 'rites' },
  { key: 'degree', label: 'Grado', kind: 'text' },
  { key: 'section', label: 'Sezione', kind: 'text' },
  { key: 'subject', label: 'Oggetto', kind: 'area' },
  { key: 'valueCents', label: 'Valore (€)', kind: 'cents' },
  { key: 'valueIndeterminable', label: 'Valore indeterminabile', kind: 'bool' },
  { key: 'summerSuspension', label: 'Sospensione feriale', kind: 'select', options: { yes: 'Sì', no: 'No' } },
  { key: 'status', label: 'Stato', kind: 'select', options: PROCEEDING_STATUS_LABEL, nullable: false },
  { key: 'decisionNumber', label: 'Numero della decisione', kind: 'text' },
  { key: 'outcome', label: 'Esito', kind: 'area' },
  { key: 'costsAwardedCents', label: 'Spese liquidate (€)', kind: 'cents' },
  { key: 'costsCollectedCents', label: 'Spese incassate (€)', kind: 'cents' },
  { key: 'notes', label: 'Note', kind: 'area' },
];

/** The type a proceeding has when it is an insolvency proceeding: the firm's list says «Concorsuale». */
export const isInsolvencyType = (type: string | null): boolean => type !== null && type.trim().toLowerCase() === 'concorsuale';

/**
 * The fields of an insolvency proceeding's own data (T199, the firm's workbook). The debtor and the curator are the
 * proceeding's parties, the credit is its value and the dates are its events: none of them is here.
 */
export const INSOLVENCY_FIELDS: RecordField[] = [
  { key: 'procedureType', label: 'Tipo di procedura', kind: 'text', help: 'Per esempio: fallimento, liquidazione giudiziale, concordato preventivo.' },
  { key: 'rank', label: 'Rango', kind: 'text', help: 'Per esempio: privilegiato art. 2751-bis n. 2.' },
  { key: 'claimStatus', label: 'Stato della domanda', kind: 'select', options: CLAIM_STATUS_LABEL },
  { key: 'notes', label: 'Note', kind: 'area' },
];

/** An event's own fields; the date is the one written by hand, or, over a computed one, the date that replaces it. */
export const EVENT_FIELDS: RecordField[] = [
  { key: 'title', label: 'Titolo', kind: 'text', required: true },
  // An event may have no date («Senza data», T199): left empty it stays among the alerts, and it has no time of day either.
  { key: 'date', label: 'Data', kind: 'date', show: (v) => v.origin == null, help: 'Se non si sa ancora, lasciala vuota: l’evento resta «Senza data» tra gli avvisi.' },
  { key: 'time', label: 'Ora', kind: 'time', show: (v) => v.origin == null && v.date != null },
  { key: 'manualOverride', label: 'Data scritta a mano al posto di quella calcolata', kind: 'date', show: (v) => v.origin != null },
  { key: 'mode', label: 'Modalità', kind: 'select', options: EVENT_MODE_LABEL, show: (v) => v.type === 'hearing' },
  { key: 'channel', label: 'Canale di notifica', kind: 'select', options: EVENT_CHANNEL_LABEL, show: (v) => v.type === 'deadline' },
  { key: 'receivedAtTime', label: 'Ora di ricezione', kind: 'time', show: (v) => v.channel === 'pec' },
  // What the two alerts of a telematic filing («Manca accettazione», «Ricevute da archiviare») ask for: only these settle them.
  { key: 'receiptsComplete', label: 'Ricevute complete', kind: 'bool', show: (v) => v.type === 'deadline' && v.channel === 'telematic' },
  { key: 'receiptsArchived', label: 'Ricevute archiviate', kind: 'bool', show: (v) => v.type === 'deadline' && v.channel === 'telematic' },
  // The firm's «Anomalia»: a receipt that says the filing or the notice went wrong; the core raises «Anomalia nel deposito» for both channels with receipts.
  { key: 'receiptsAnomaly', label: 'Anomalia nelle ricevute', kind: 'bool', show: (v) => v.type === 'deadline' && (v.channel === 'telematic' || v.channel === 'pec') },
  { key: 'responsibleMemberId', memberOf: 'responsible', label: 'Responsabile', kind: 'member', help: 'Se vuoto, risponde il responsabile della pratica.' },
  { key: 'peremptory', label: 'Termine perentorio', kind: 'bool' },
  { key: 'toVerify', label: 'Da verificare', kind: 'bool' },
  { key: 'noticeDays', label: 'Preavviso (giorni)', kind: 'number' },
  { key: 'expectedAmountCents', label: 'Importo atteso (€)', kind: 'cents', show: (v) => v.type === 'deadline' },
  { key: 'notes', label: 'Note', kind: 'area' },
];
