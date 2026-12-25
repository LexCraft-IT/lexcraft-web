/**
 * What a stored note is on, read back from its key (`buildItemKey` and `buildWireNormaKey`), which is all the server
 * keeps: the act's type, number and date with every sign but the hyphen taken out, then the article. The act is told
 * only when the key read back is written again the same, so a note never opens another act.
 */
import type { NormaVisitata, SearchParams } from '../types';
import type { DecisionIdentity } from '../types/decisions';
import { ACT_TYPES as LISTED_TYPES } from '../constants/actTypes';
import { partOf, splitArticleNumberId } from './articleParts';
import { formatDecisionShort, identityFromKey } from './decisionLinks';
import { buildItemKey } from './normaKeys';
import { quickNormParamsOf } from './quickNormParams';
import { shortNorm } from './sources';
import { ACT_TYPES, CODES_TABLE, EU_ACTS, NAMED_ACTS } from './sources/actTypes';
import { parseWireNormaKey } from './storeApiMappers';
import { normalizeArticleId } from './treeUtils';

export type OwnNoteTarget =
  | { kind: 'norm'; label: string; params: SearchParams }
  | { kind: 'decision'; label: string; identity: DecisionIdentity }
  /** A key that names no act this app knows: shown, never opened. */
  | { kind: 'unknown'; label: string };

const slugOf = (type: string) => buildItemKey({ tipo_atto: type.toLowerCase(), numero_articolo: '' } as NormaVisitata);

/** Each known type by what a key keeps of it («codice-di-procedura-civile»). */
const TYPE_BY_SLUG: ReadonlyMap<string, string> = new Map(
  [...LISTED_TYPES.map((act) => act.value), ...Object.keys(CODES_TABLE), ...Object.keys(ACT_TYPES), ...Object.keys(EU_ACTS), ...Object.keys(NAMED_ACTS)]
    .map((type): [string, string] => [slugOf(type), type.toLowerCase()]),
);
/** The codes that are an annex of their decree, by that decree's type: «codice civile» → «regio decreto». */
const DECREE_OF_CODE: ReadonlyMap<string, string> = new Map(
  Object.entries(CODES_TABLE).flatMap(([name, urn]): Array<[string, string]> => {
    const [type, , annex] = urn.split(':');
    return annex ? [[name.toLowerCase(), type.replace(/\./g, ' ')]] : [];
  }),
);
const DAY_OR_YEAR = /^\d{4}(?:-\d{2}-\d{2})?$/;
/** The old sections of an article (Brocardi's, D-078): their notes are the article's. */
const RETIRED_SECTION = '/brocardi/';

export function readOwnNoteTarget(wireKey: string): OwnNoteTarget {
  const { normaKey, articleId } = parseWireNormaKey(wireKey);
  const identity = identityFromKey(normaKey);
  if (identity) return { kind: 'decision', identity, label: formatDecisionShort(identity) };

  const retired = articleId.indexOf(RETIRED_SECTION);
  let number = retired === -1 ? articleId : articleId.slice(0, retired);
  let allegato: string | undefined;
  const colon = number.indexOf(':');
  if (number.startsWith('all') && colon > 3) {
    allegato = number.slice(3, colon);
    number = number.slice(colon + 1);
  }
  const { article, parte } = splitArticleNumberId(number);
  // The key's own end, from the article: what stands before it is the act.
  const end = buildItemKey({ tipo_atto: '', numero_articolo: article, allegato, parte } as NormaVisitata);
  const unknown: OwnNoteTarget = { kind: 'unknown', label: [article && `art. ${article}`, normaKey.split('--')[0].replace(/-/g, ' ')].filter(Boolean).join(' ') };
  if (!article || !normaKey.endsWith(end)) return unknown;
  const [slug, ...rest] = normaKey.slice(0, -end.length).split('--');
  const type = TYPE_BY_SLUG.get(slug);
  if (!type || rest.length > 2) return unknown;
  // One alone is a date when it is a whole day, else a number.
  const [first, second] = rest;
  const dated = second === undefined && first !== undefined && first.length === 10 && DAY_OR_YEAR.test(first);
  const norma = {
    tipo_atto: type,
    numero_atto: dated ? undefined : first,
    data: dated ? first : second,
    numero_articolo: article,
    ...(allegato ? { allegato } : {}),
    ...(parte ? { parte } : {}),
  } as NormaVisitata;
  if ((norma.data && !DAY_OR_YEAR.test(norma.data)) || buildItemKey(norma) !== normaKey) return unknown;
  // An act known whole with no annex is the act's own text: the source takes an annex left out as «the usual one», which
  // for the codice civile is annex 2, another article 1. An empty one asks for the act's own (`app.py`).
  const ownText = !allegato && !!norma.numero_atto && norma.data?.length === 10;
  const decree = ownText ? DECREE_OF_CODE.get(type) : undefined;
  return {
    kind: 'norm',
    label: shortNorm(decree ? { ...norma, tipo_atto: decree } : norma),
    params: { ...quickNormParamsOf(norma), ...(ownText ? { annex: '' } : {}) },
  };
}

/**
 * Whether a note's key is on this article though written another way: a key made from a row that had only «codice
 * civile, 2043», when the source answers with the act whole. Its note is not among the article's own.
 */
export function isOnArticle(wireKey: string, norma: NormaVisitata): boolean {
  const target = readOwnNoteTarget(wireKey);
  if (target.kind !== 'norm') return false;
  const { act_type, act_number, date, article, annex, parte } = target.params;
  const same = (a: string | undefined, b: string | undefined) => !a || !b || a === b;
  return act_type === norma.tipo_atto.toLowerCase()
    && normalizeArticleId(article) === normalizeArticleId(norma.numero_articolo)
    && parte === partOf(norma.parte)
    && (annex === undefined || annex.toLowerCase() === (norma.allegato ?? '').toLowerCase())
    && same(act_number.toLowerCase(), norma.numero_atto?.toLowerCase())
    && same(date.slice(0, 4), norma.data?.slice(0, 4));
}
