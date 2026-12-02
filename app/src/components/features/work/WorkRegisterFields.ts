import type { RecordField } from './WorkRegisterRecord';
import {
  EVENT_CHANNEL_LABEL, EVENT_MODE_LABEL, PRACTICE_STATUS_LABEL, PROCEEDING_STATUS_LABEL, QUOTE_STATUS_LABEL,
} from './workLabels';

/** The fields of the three levels, in the order a lawyer fills them first. Keys are the server's (`types/work.ts`). */

export const PRACTICE_FIELDS: RecordField[] = [
  { key: 'client', label: 'Cliente', kind: 'text' },
  { key: 'counterparty', label: 'Controparte', kind: 'text' },
  { key: 'responsible', label: 'Responsabile', kind: 'text', list: 'persons' },
  { key: 'collaborator', label: 'Collaboratore', kind: 'text', list: 'persons' },
  { key: 'status', label: 'Stato', kind: 'select', options: PRACTICE_STATUS_LABEL, nullable: false },
  { key: 'counterpartyLawyer', label: 'Avvocato di controparte', kind: 'text' },
  { key: 'counterpartyLawyerPec', label: 'PEC dell’avvocato di controparte', kind: 'text' },
  { key: 'quoteStatus', label: 'Preventivo', kind: 'select', options: QUOTE_STATUS_LABEL },
  { key: 'quoteAmountCents', label: 'Importo del preventivo (€)', kind: 'cents' },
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
  { key: 'judge', label: 'Giudice', kind: 'text' },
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

/** An event's own fields; the date is the one written by hand, or, over a computed one, the date that replaces it. */
export const EVENT_FIELDS: RecordField[] = [
  { key: 'title', label: 'Titolo', kind: 'text', required: true },
  { key: 'date', label: 'Data', kind: 'date', show: (v) => v.origin == null },
  { key: 'time', label: 'Ora', kind: 'time', show: (v) => v.origin == null },
  { key: 'manualOverride', label: 'Data scritta a mano al posto di quella calcolata', kind: 'date', show: (v) => v.origin != null },
  { key: 'mode', label: 'Modalità', kind: 'select', options: EVENT_MODE_LABEL, show: (v) => v.type === 'hearing' },
  { key: 'channel', label: 'Canale di notifica', kind: 'select', options: EVENT_CHANNEL_LABEL, show: (v) => v.type === 'deadline' },
  { key: 'receivedAtTime', label: 'Ora di ricezione', kind: 'time', show: (v) => v.channel === 'pec' },
  { key: 'responsible', label: 'Responsabile', kind: 'text', list: 'persons' },
  { key: 'peremptory', label: 'Termine perentorio', kind: 'bool' },
  { key: 'toVerify', label: 'Da verificare', kind: 'bool' },
  { key: 'noticeDays', label: 'Preavviso (giorni)', kind: 'number' },
  { key: 'expectedAmountCents', label: 'Importo atteso (€)', kind: 'cents', show: (v) => v.type === 'deadline' },
  { key: 'notes', label: 'Note', kind: 'area' },
];
