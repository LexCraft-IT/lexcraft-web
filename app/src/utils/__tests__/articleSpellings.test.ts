import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readNormQuery } from '../normQuery';
import { extractCitations } from '../citationMatcher';
import { toApiArticleNumber } from '../citationParser';
import { ARTICLE_ORDINAL_SUFFIXES } from '../articleSuffixes';

// An article with a Latin ordinal, however it is typed, is one article (T203). The owner, 17 December 2026: «ho visto
// che per le ricerche bis, ter etc... serve per forza il trattino. Non va bene». The cases are the convention's
// (conventions/sources/article-spellings.json), which the core's read_norm_query (/parse_query) asserts too.

interface Spellings {
  cases: Array<{ id: string; typed: string; act_type: { value: string }; article: { value: string } }>;
}
function spellings(from: string): Spellings {
  for (let dir = from; ; dir = dirname(dir)) {
    const file = join(dir, 'conventions', 'sources', 'article-spellings.json');
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as Spellings;
    if (dirname(dir) === dir) throw new Error('conventions/sources/article-spellings.json not found above ' + from);
  }
}
const CASES = spellings(__dirname).cases;

describe('the search reads the convention’s spellings', () => {
  it.each(CASES.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const { citation, ready } = readNormQuery(c.typed);
    expect(citation?.act_type).toBe(c.act_type.value);
    expect(citation?.article).toBe(c.article.value);
    expect(ready).toBe(true);
  });
});

describe('every suffix of the table, in every spelling', () => {
  const suffixes = ARTICLE_ORDINAL_SUFFIXES.filter((s) => s !== 'semel');
  const spellingsOf = (s: string) => [`25 ${s}`, `25${s}`, `25-${s}`, `25 - ${s}`, `25‑${s}`, `25 – ${s}`, `25 ${s.toUpperCase()}`];
  it.each(suffixes)('%s', (suffix) => {
    for (const typed of spellingsOf(suffix)) {
      expect(toApiArticleNumber(typed)).toBe(`25-${suffix}`);
      for (const query of [`art. ${typed} c.p.`, `${typed} c.p.`, `c.p. ${typed}`]) {
        expect(readNormQuery(query).citation?.article, query).toBe(`25-${suffix}`);
      }
    }
  });
});

describe('a bare number is an article only beside an act with no number of its own', () => {
  it.each(['l. 241/1990', 'd.lgs. 231/2001'])('%s', (query) => {
    expect(readNormQuery(query).citation?.article).toBeUndefined();
  });
});

describe('the citations in a text read the same spellings', () => {
  it.each([
    ["Si veda l'art. 615 ter c.p. in materia.", '615-ter'],
    ["Si veda l'art. 615ter c.p. in materia.", '615-ter'],
    ["Si veda l'art. 615 - ter c.p. in materia.", '615-ter'],
    ["Si veda l'art.615ter c.p. in materia.", '615-ter'],
    ["Si veda l'art. 615\u2011ter c.p. in materia.", '615-ter'],
    ["Si veda l'art. 615 \u2013 ter c.p. in materia.", '615-ter'],
    ["Si veda l'art. 615 TER c.p. in materia.", '615-ter'],
    ["Si veda l'art. 669 terdecies c.p.c. in materia.", '669-terdecies'],
    ["Si veda l'art. 21 octies l. 241/1990 in materia.", '21-octies'],
  ])('%s', (text, article) => {
    expect(extractCitations(text).map((c) => c.parsed.article)).toEqual([article]);
  });

  it('«art. 5 bisogna» is art. 5, and «480 terzo comma» is not 480-ter', () => {
    expect(extractCitations("l'art. 5 c.c. bisogna").map((c) => c.parsed.article)).toEqual(['5']);
    expect(extractCitations("l'art. 480 terzo comma c.p.").map((c) => c.parsed.article)).not.toContain('480-ter');
  });
});

describe('the values of the ordinals', () => {
  it('every ordinal of the table has its value, 2 to 50, «semel» none', async () => {
    const { ARTICLE_ORDINAL_VALUES } = await import('../articleSuffixes');
    expect(new Set(Object.keys(ARTICLE_ORDINAL_VALUES))).toEqual(new Set(ARTICLE_ORDINAL_SUFFIXES.filter((s) => s !== 'semel')));
    expect([...new Set(Object.values(ARTICLE_ORDINAL_VALUES))].sort((a, b) => a - b)).toEqual(Array.from({ length: 49 }, (_, i) => i + 2));
    expect([ARTICLE_ORDINAL_VALUES.nonies, ARTICLE_ORDINAL_VALUES.vicessemel, ARTICLE_ORDINAL_VALUES.quinquagies]).toEqual([9, 21, 50]);
  });

  it('the dossier orders the articles past vicies by their value', async () => {
    const { compareArticles } = await import('../../components/features/dossier/dossierLayout');
    const norm = (numero_articolo: string) => ({ tipo_atto: 'decreto legislativo', numero_articolo } as never);
    const order = ['25-vicester', '25', '25-quinquagies', '25-vicesbis', '25-vicies']
      .map(norm).sort(compareArticles).map((n: { numero_articolo: string }) => n.numero_articolo);
    expect(order).toEqual(['25', '25-vicies', '25-vicesbis', '25-vicester', '25-quinquagies']);
  });
});
