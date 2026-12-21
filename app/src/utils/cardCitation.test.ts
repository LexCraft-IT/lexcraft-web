import { describe, expect, it } from 'vitest';
import { cardCitation } from './decisionLinks';
import { parseDecisionCitation } from './decisionCitationParser';
import type { DecisionIdentity } from '../types/decisions';

// A card's decision is sent as words, never as a key (T212): the words must read back to the decision being read, court
// by court, with what the identity holds beyond the short form (an administrative kind, an ECtHR judgment's day).

const NOW = new Date('2026-12-21T12:00:00Z');

const CASES: Array<[string, DecisionIdentity, Record<string, unknown>]> = [
  ['Cass. civ., n. 31310/2024', { corte: 'cassazione', archivio: 'civile', numero: 31310, anno: 2024 }, {}],
  ['Cass. pen., n. 10787/2024', { corte: 'cassazione', archivio: 'penale', numero: 10787, anno: 2024 }, {}],
  ['Corte cost., n. 71/2020', { corte: 'corte_costituzionale', numero: 71, anno: 2020 }, {}],
  ['Corte giust. UE, C-634/21', { corte: 'corte_giustizia_ue', numero: 634, anno: 2021 }, {}],
  ['Corte giust. UE, causa 6/64', { corte: 'corte_giustizia_ue', numero: 6, anno: 1964 }, {}],
  ['Trib. UE, T-12/20', { corte: 'tribunale_ue', numero: 12, anno: 2020 }, {}],
  ['Corte EDU, ric. n. 43517/09, 8 gennaio 2013', { corte: 'corte_edu', numero: 43517, anno: 2009, data: '2013-01-08' }, { data: '2013-01-08' }],
  ['Cons. Stato, sent. n. 2270/2019', { corte: 'consiglio_di_stato', provvedimento: 'sent', numero: 2270, anno: 2019 }, { tipo: 'sentenza' }],
  ['Cons. Stato, ord. n. 2270/2019', { corte: 'consiglio_di_stato', provvedimento: 'ocau', numero: 2270, anno: 2019 }, { tipo: 'ordinanza' }],
  ['TAR Lazio, Roma, sent. n. 1234/2024', { corte: 'tar', sede: 'roma', provvedimento: 'sent', numero: 1234, anno: 2024 }, { sede: 'roma', tipo: 'sentenza' }],
];

describe('cardCitation: words the server reads back to the decision', () => {
  it('names no administrative measure of a kind with no family: the reader adds the decision', () => {
    expect(cardCitation({ corte: 'consiglio_di_stato', provvedimento: 'pare', numero: 1, anno: 2023 })).toBeNull();
  });

  it.each(CASES)('%s', (name, identity, extra) => {
    const words = cardCitation(identity) ?? "";
    expect(words).toBe(name);
    const read = parseDecisionCitation(words, { now: NOW });
    expect(read, words).not.toBeNull();
    // The kind is read back as its family (`tipo`), the day as `data`: both in `extra`.
    const core = { corte: identity.corte, numero: identity.numero, anno: identity.anno, ...(identity.archivio ? { archivio: identity.archivio } : {}) };
    expect(read).toMatchObject({ ...core, ...extra });
  });
});
