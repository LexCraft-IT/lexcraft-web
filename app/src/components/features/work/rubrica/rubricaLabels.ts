import type { PartyConflict, PartyRole, PartySide, SubjectKind, SubjectRole } from '../../../../types/work';
import { PARTY_ROLE_LABEL } from '../workParties';

export { PARTY_ROLE_LABEL };

export const KIND_LABEL: Record<SubjectKind, string> = { person: 'Persona', organisation: 'Società o ente' };

/** The side as words: never only a colour. */
export const SIDE_LABEL: Record<PartySide, string> = { ours: 'Dalla nostra parte', theirs: 'Dalla parte avversa', neutral: 'Neutrale' };

export const ROLE_ORDER = Object.keys(PARTY_ROLE_LABEL) as PartyRole[];

export const CONFLICT_BY: Record<PartyConflict['by'], string> = {
  same_subject: 'lo stesso soggetto',
  same_tax_code: 'un soggetto con lo stesso codice fiscale',
};

export const DUPLICATE_BY = { same_name: 'Stesso nome', same_tax_code: 'Stesso codice fiscale' } as const;

export const roleText = (role: Pick<SubjectRole, 'role' | 'side'>) => `${PARTY_ROLE_LABEL[role.role]} (${SIDE_LABEL[role.side].toLowerCase()})`;

/** The fields of a subject's card, in the order the form and the card show them. */
export const SUBJECT_FIELDS = [
  { key: 'taxCode', label: 'Codice fiscale' },
  { key: 'vatNumber', label: 'Partita IVA' },
  { key: 'address', label: 'Indirizzo' },
  { key: 'phone', label: 'Telefono' },
  { key: 'email', label: 'Email' },
  { key: 'pec', label: 'PEC' },
  { key: 'notes', label: 'Note' },
] as const;
export type SubjectFieldKey = (typeof SUBJECT_FIELDS)[number]['key'];
