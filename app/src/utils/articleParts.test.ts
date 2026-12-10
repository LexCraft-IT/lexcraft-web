import { describe, expect, it } from 'vitest';
import {
  articleIdLabel, articleNumberId, articleNumberLabel, partOf, rangeHoldsComma, splitArticleNumberId, treeParts, withParts,
} from './articleParts';
import { articleLabel as rowLabel, buildActTree } from './actTree';
import { crossReferenceParams } from '../components/features/practice/hostGestures';
import { buildItemKey, uniqueArticleIdFromNorma } from './normaKeys';
import { findArticleByNormalizedId } from './articleIds';
import { normalizeArticleId } from './treeUtils';
import { citeNorm, shortNorm, rebuildNormEntry } from './sources';
import { searchRequestBody } from './searchRequest';
import { compareArticles, articleLabel } from '../components/features/dossier/dossierLayout';
import { computeNormaGroups, dossierContainsArticle, normaForDossier, searchParamsFromGroup, searchParamsFromNorma } from '../components/features/dossier/dossierUtils';
import { dossierArticleKey } from '../components/features/practice/practiceDossierItems';
import type { ArticleData, Dossier, DossierItem, NormaVisitata } from '../types';

const first: NormaVisitata = { tipo_atto: 'legge', data: '2006-12-27', numero_atto: '296', numero_articolo: '1' };
const eighth: NormaVisitata = { ...first, parte: '701-800' };

describe('a part of a split article is an entry of its own (G-387 (a))', () => {
  it('its keys are the server\'s, and the first part keeps the article\'s', () => {
    expect(buildItemKey(first)).toBe('legge--296--2006-12-27--1');
    expect(buildItemKey(eighth)).toBe('legge--296--2006-12-27--1--c701-800');
    expect(uniqueArticleIdFromNorma(first)).toBe('1');
    expect(uniqueArticleIdFromNorma(eighth)).toBe('1~c701-800');
    expect(uniqueArticleIdFromNorma({ ...eighth, allegato: '2' })).toBe('all2:1~c701-800');
  });

  it('a value that is no range is no part, as the server reads it', () => {
    for (const parte of ['', '701', '701-', 'x-y', '701-800; drop', 'a'.repeat(50)]) {
      expect(partOf(parte)).toBeUndefined();
      expect(buildItemKey({ ...first, parte })).toBe(buildItemKey(first));
      expect(citeNorm({ ...first, parte })).toBe(citeNorm(first));
    }
  });

  it('an id with a part survives the comparison, and is split back', () => {
    expect(normalizeArticleId('1~c701-800')).toBe('1~c701-800');
    expect(normalizeArticleId('2 bis~c1-50')).toBe('2-bis~c1-50');
    expect(normalizeArticleId('2bis~c1-50')).toBe('2-bis~c1-50');
    expect(splitArticleNumberId(articleNumberId(eighth))).toEqual({ article: '1', parte: '701-800' });
    expect(splitArticleNumberId('2-bis')).toEqual({ article: '2-bis' });
    const rows = [{ norma_data: first }, { norma_data: eighth }] as ArticleData[];
    expect(findArticleByNormalizedId(rows, '1')).toBe(rows[0]);
    expect(findArticleByNormalizedId(rows, '1~c701-800')).toBe(rows[1]);
    expect(findArticleByNormalizedId(rows, '1~c801-900')).toBeUndefined();
  });

  it('is cited with its commas (G-389, Q2)', () => {
    expect(citeNorm(eighth)).toBe('art. 1, commi 701-800, l. 27 dicembre 2006, n. 296');
    expect(shortNorm(eighth)).toBe('art. 1 (commi 701-800) l. 296/2006');
    expect(articleNumberLabel(eighth)).toBe('1 (commi 701-800)');
    expect(articleLabel(eighth)).toBe('art. 1 (commi 701-800)');
  });

  it('is asked for as itself', () => {
    expect(searchRequestBody(searchParamsFromNorma(eighth))).toMatchObject({ article: '1', parte: '701-800' });
    expect('parte' in searchRequestBody(searchParamsFromNorma(first))).toBe(false);
  });
});

describe('a part in a practice', () => {
  const item = (id: string, data: NormaVisitata) => ({ id, type: 'norma', data }) as DossierItem;

  it('is saved, found and told apart from the other parts', () => {
    const act = { tipo_atto: 'legge', data: '2006-12-27', numero_atto: '296' };
    expect(normaForDossier(act, { norma_data: eighth } as ArticleData).parte).toBe('701-800');
    expect('parte' in normaForDossier(act, { norma_data: first } as ArticleData)).toBe(false);
    const dossier = { items: [item('a', first)] } as Dossier;
    expect(dossierContainsArticle(dossier, first)).toBe(true);
    expect(dossierContainsArticle(dossier, eighth)).toBe(false);
    expect(dossierArticleKey(first)).not.toBe(dossierArticleKey(eighth));
  });

  it('is sorted by its commas and opened by a search of its own', () => {
    const parts = ['1001-1100', '701-800', undefined, '101-200'].map((parte) => ({ ...first, ...(parte ? { parte } : {}) }));
    expect([...parts].sort(compareArticles).map((n) => n.parte)).toEqual([undefined, '101-200', '701-800', '1001-1100']);
    const groups = computeNormaGroups([item('a', first), item('b', eighth), item('c', { ...first, numero_articolo: '2' })]);
    expect(groups.flatMap(searchParamsFromGroup).map((p) => [p.article, p.parte])).toEqual([['1,2', undefined], ['1', '701-800']]);
  });

  it('is kept when a practice is imported, and refused when malformed', () => {
    const kept = rebuildNormEntry(eighth);
    expect(kept.ok && kept.entry.parte).toBe('701-800');
    expect(rebuildNormEntry({ ...first, parte: 'tutti' }).ok).toBe(false);
  });
});

describe('the index of an act with a split article', () => {
  // As `/fetch_tree` answers for l. 296/2006, and an annex with an article 1 of its own.
  const tree = [
    'TITOLO I',
    { numero: '1', allegato: null, parte: null, commi: '1-100' },
    { numero: '1', allegato: null, parte: '101-200', commi: '101-200' },
    { numero: '1', allegato: null, parte: '201-250', commi: '201-250' },
    { numero: '2', allegato: null },
    { numero: '1', allegato: 'A' },
  ];
  const numbers = (parts: boolean, annex: string | null = null) => JSON.stringify(buildActTree(tree, annex, [], parts)).match(/"numero":"[^"]+"/g);

  it('lists the article once, or each part in its place', () => {
    expect(numbers(false)).toEqual(['"numero":"1"', '"numero":"2"']);
    expect(numbers(true)).toEqual(['"numero":"1"', '"numero":"1~c101-200"', '"numero":"1~c201-250"', '"numero":"2"']);
    expect(numbers(true, 'A')).toEqual(['"numero":"1"']);
    expect(rowLabel('1~c101-200')).toBe('Art. 1 (commi 101-200)');
    expect(rowLabel('Indice allegati')).toBe('Indice allegati');
  });

  it('the arrows walk the parts after their article', () => {
    expect(withParts(['1', '2'], treeParts(tree, null))).toEqual(['1', '1~c101-200', '1~c201-250', '2']);
    expect(withParts(['1'], treeParts(tree, 'A'))).toEqual(['1']);
    expect(articleIdLabel('1~c101-200')).toBe('1 (commi 101-200)');
  });

  it('a comma typed finds its part', () => {
    expect(rangeHoldsComma('701-800', '773')).toBe(true);
    expect(rangeHoldsComma('701-800', '773-bis')).toBe(true);
    expect(rangeHoldsComma('701-800', '801')).toBe(false);
    expect(rangeHoldsComma('', '773')).toBe(false);
  });

  it('a part is asked for with its article', () => {
    expect(crossReferenceParams('1~c101-200', first)).toMatchObject({ article: '1', parte: '101-200' });
    expect('parte' in crossReferenceParams('1', eighth)).toBe(false);
  });
});
