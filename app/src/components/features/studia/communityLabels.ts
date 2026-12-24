import type { AutoreScheda, LicenzaScheda, OrdineComunita, StatoComunita } from '../../../types/comunita';
import type { FormatoScheda, Materia } from '../../../types/studia';

export const STATO_COMUNITA_LABEL: Record<StatoComunita, string> = {
  proposta: 'Proposta',
  validata: 'Validata',
};

export const ORDINE_COMUNITA_LABEL: Record<OrdineComunita, string> = {
  recenti: 'Recenti',
  votate: 'Più utili',
};

/** Where each licence's deed is read, in Italian. */
export const LICENZA_URL: Record<LicenzaScheda, string> = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/deed.it',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/deed.it',
};

/** The author's name as the page writes it: the Forum's view of them, or «autore non indicato» when the server hides it. */
export function authorName(author: Pick<AutoreScheda, 'name' | 'identity'>): string {
  return author.identity === 'hidden' ? 'autore non indicato' : author.name;
}

/** «Maria Rossi · Avvocata»: the name, then the qualification the person's Forum profile gives, when it says one («altro» says none). */
export function authorLine(author: AutoreScheda): string {
  const name = authorName(author);
  return author.qualification && author.qualification !== 'altro' ? `${name} · ${author.qualification}` : name;
}

/** What the filter row holds; the order is always one of the two. */
export interface CommunityFilterState {
  materia?: Materia;
  formato?: FormatoScheda;
  stato?: StatoComunita;
  ordine: OrdineComunita;
}

export const NO_COMMUNITY_FILTERS: CommunityFilterState = { ordine: 'recenti' };
