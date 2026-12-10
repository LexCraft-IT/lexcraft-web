import type { MemberRole, MemberState } from '../../../../types/work';
import { parseEuros } from '../addebiti/addebitiFormat';

export const ROLE_LABEL: Record<MemberRole, string> = {
  owner: 'Titolare', associate: 'Associato', collaborator: 'Collaboratore', trainee: 'Praticante', staff: 'Segreteria',
};
export const ROLES = Object.keys(ROLE_LABEL) as MemberRole[];
export const STATE_LABEL: Record<MemberState, string> = { active: 'Attivo', invited: 'Invitato', left: 'Uscito' };
export const STATES = Object.keys(STATE_LABEL) as MemberState[];

/** «120», «120,50» or «1.250,50» (euros) → cents, read as the rest of Work reads them; null when empty; undefined when it is not an amount. */
export function eurosToCents(text: string): number | null | undefined {
  if (text.trim() === '') return null;
  return parseEuros(text) ?? undefined;
}
export const centsToEuros = (cents: number | null): string => (cents === null ? '' : (cents / 100).toFixed(2).replace('.', ','));
export const rateLabel = (cents: number): string => `${(cents / 100).toFixed(2).replace('.', ',')} € all’ora`;
