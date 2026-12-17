import { workService } from '../../../services/workService';
import type { PartyRole, PartySide, SubjectKind } from '../../../types/work';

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
  trustee: 'Curatore',
  other: 'Altro',
};

/** The side a role stands on unless the lawyer says otherwise: a copy of the core's `DEFAULT_SIDE` (`work/validation.ts`). */
export const DEFAULT_SIDE: Record<PartyRole, PartySide> = {
  client: 'ours', counterparty: 'theirs', counterparty_lawyer: 'theirs', co_counsel: 'ours', domiciliary: 'ours',
  judge: 'neutral', expert: 'neutral', third_party: 'neutral', trustee: 'neutral', other: 'neutral',
};

/** The titles the address book's search sets aside (core `work/names.ts`, `TITLE`). */
const TITLE = /^(?:(?:dott\.ssa|sig\.ra)(?:\s+|$)|(?:avv|dott|ing|sig|prof)\.\s*)/;

/**
 * The name as the address book's search reads it: lower case, no accents, single spaces, leading titles set aside. A
 * copy of the core's `searchNameOf` (`work/names.ts`), so the web takes as «the same name» what the search found.
 */
export function searchNameOf(name: string): string {
  let text = name.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[%_]+/g, ' ').replace(/\s+/g, ' ').trim();
  for (;;) {
    const title = TITLE.exec(text);
    if (!title) break;
    const rest = text.slice(title[0].length).trim();
    if (rest.length === 0) break;
    text = rest;
  }
  return text;
}

/** The company forms a name may end in, without dots (core `work/names.ts`, `COMPANY_FORMS`). */
const COMPANY_FORMS = new Set(['srl', 'srls', 'spa', 'sas', 'snc', 'ss', 'soccoop']);

/** A first guess of person or organisation, from the company form a name ends in: a copy of the core's `kindOfName`. */
export function kindOfName(name: string): SubjectKind {
  const words = name.trim().toLowerCase().split(/\s+/).map((word) => word.replace(/\./g, '')).filter((word) => word.length > 0);
  if (words.length < 2) return 'person';
  const last = words[words.length - 1];
  if (COMPANY_FORMS.has(last)) return 'organisation';
  if (words.length >= 3 && last === 'coop' && words[words.length - 2] === 'soc') return 'organisation';
  return 'person';
}

/**
 * Puts a subject named as written into a practice with a role: the address book's subject of the same name, as the
 * search reads it, when there is one, else a new one. Used where a form asks a name and not a subject (a new practice's client and
 * counterparty); the «Soggetti» tab chooses from the address book instead.
 */
export async function addPartyByName(practice: string, name: string, role: PartyRole): Promise<void> {
  const wanted = name.trim();
  // The same name as the search reads it. A subject found only by an alias (a merged name) is not taken: the «Soggetti»
  // tab chooses it from the address book, and a twin made here is proposed among the duplicates.
  const key = searchNameOf(wanted);
  const found = (await workService.subjects({ q: wanted })).items.find((row) => searchNameOf(row.name) === key);
  const subjectId = found?.id ?? (await workService.createSubject({ kind: kindOfName(wanted), name: wanted })).id;
  await workService.createParty(practice, { subjectId, role });
}
