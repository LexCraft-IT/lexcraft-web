/**
 * What a stored note is on, read back from its key (`buildItemKey` and `buildWireNormaKey`), which is all the server
 * keeps: the act's type, number and date with every sign but the hyphen taken out, then the article. The act is told
 * only when the key read back is written again the same, so a note never opens another act.
 */
import type { NormaVisitata, SearchParams } from '../types';
import type { DecisionIdentity } from '../types/decisions';
import { ACT_TYPES as LISTED_TYPES } from '../constants/actTypes';
import { splitArticleNumberId } from './articleParts';
import { formatDecisionShort, identityFromKey } from './decisionLinks';
import { buildItemKey } from './normaKeys';
import { quickNormParamsOf } from './quickNormParams';
import { shortNorm } from './sources';
import { ACT_TYPES, CODES_TABLE, EU_ACTS, NAMED_ACTS } from './sources/actTypes';
import { parseWireNormaKey } from './storeApiMappers';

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
  return { kind: 'norm', label: shortNorm(norma), params: quickNormParamsOf(norma) };
}
