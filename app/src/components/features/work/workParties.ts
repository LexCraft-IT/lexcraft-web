import { workService } from '../../../services/workService';
import type { PartyRole, SubjectKind } from '../../../types/work';

/** The roles a party may have, in Italian, in the order a form offers them. */
export const PARTY_ROLE_LABEL: Record<PartyRole, string> = {
  client: 'Cliente',
  counterparty: 'Controparte',
  counterparty_lawyer: 'Avvocato di controparte',
  co_counsel: 'Codifensore',
  domiciliary: 'Domiciliatario',
  judge: 'Giudice',
  expert: 'Consulente',
  third_party: 'Terzo',
  other: 'Altro',
};

// A name that ends in a company form names an organisation (as the core's `kindOfName`); anything else a person.
const COMPANY_FORM = /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|s\.?a\.?p\.?a\.?|soc\.?\s*coop\.?|società|onlus|ets|a\.?p\.?s\.?|associazione|fondazione|consorzio|comune|ministero|regione|provincia|agenzia|ente|banca|spa|srl)\b\.?$/i;
export const kindOfName = (name: string): SubjectKind => (COMPANY_FORM.test(name.trim()) ? 'organisation' : 'person');

/**
 * Puts a subject named as written into a practice with a role: the address book's subject of that exact name (case
 * ignored) when there is one, else a new one. Used where a form asks a name and not a subject (a new practice's client and
 * counterparty); the «Soggetti» tab chooses from the address book instead.
 */
export async function addPartyByName(practice: string, name: string, role: PartyRole): Promise<void> {
  const wanted = name.trim();
  const found = (await workService.subjects({ q: wanted })).items.find((row) => row.name.trim().toLowerCase() === wanted.toLowerCase());
  const subjectId = found?.id ?? (await workService.createSubject({ kind: kindOfName(wanted), name: wanted })).id;
  await workService.createParty(practice, { subjectId, role });
}
