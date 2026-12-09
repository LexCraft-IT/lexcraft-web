import { WorkConflictError } from '../../../../services/workService';
import type { MemberRole, MemberState } from '../../../../types/work';
import { workFailure } from '../WorkRegisterRead';
import { parseEuros } from '../addebiti/addebitiFormat';

export const ROLE_LABEL: Record<MemberRole, string> = {
  owner: 'Titolare', associate: 'Associato', collaborator: 'Collaboratore', trainee: 'Praticante', staff: 'Segreteria',
};
export const ROLES = Object.keys(ROLE_LABEL) as MemberRole[];
export const STATE_LABEL: Record<MemberState, string> = { active: 'Attivo', invited: 'Invitato', left: 'Uscito' };
export const STATES = Object.keys(STATE_LABEL) as MemberState[];

/** What a refusal means for a lawyer, after the server's own sentence (which never repeats what was sent). */
const HINT: Record<string, string> = {
  self_member: 'Questa persona usa LexCraft con il proprio accesso: non si elimina e non cambia ruolo né stato.',
  member_in_use: 'Compare in pratiche, impegni o nella cronologia. Segnala che ha lasciato lo studio: resta nello storico e non si può più scegliere.',
  group_in_use: 'Alcune pratiche sono visibili solo a questo gruppo. Cambia la loro visibilità, poi togli il gruppo.',
  members_pending: 'I dati dello studio non sono ancora stati preparati su questo computer.',
};

/** The refusal as one sentence: the server's words, then what to do (a stale write has been read again). */
export function studioFailure(error: unknown, fallback: string): string {
  const base = workFailure(error, fallback);
  if (error instanceof WorkConflictError) {
    if (error.stale) return `${base} Ho riletto i dati: controlla e riprova.`;
    const hint = error.code ? HINT[error.code] : undefined;
    if (hint) return `${base} ${hint}`;
  }
  return base;
}

/** «120», «120,50» or «1.250,50» (euros) → cents, read as the rest of Work reads them; null when empty; undefined when it is not an amount. */
export function eurosToCents(text: string): number | null | undefined {
  if (text.trim() === '') return null;
  return parseEuros(text) ?? undefined;
}
export const centsToEuros = (cents: number | null): string => (cents === null ? '' : (cents / 100).toFixed(2).replace('.', ','));
export const rateLabel = (cents: number): string => `${(cents / 100).toFixed(2).replace('.', ',')} € all’ora`;
