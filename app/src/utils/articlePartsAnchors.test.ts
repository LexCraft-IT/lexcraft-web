import { describe, expect, it } from 'vitest';
import { FIRST_PART, PART_701_800 } from './__fixtures__/articleParts';
import { renderArticleHtml } from './articleRender';
import { parseArticleStructure } from './articleStructure';
import { buildItemKey, uniqueArticleIdFromNorma } from './normaKeys';
import { sanitizeHTML } from './sanitizeHtml';
import type { Highlight, NormaVisitata } from '../types';

// Root rule 23 on an article in parts: a mark is pinned by (offset, text) in one part's text. It must land there at its
// offset, never show on another part, and a mark saved on the article before parts existed must stay on the first.

const first: NormaVisitata = { tipo_atto: 'legge', data: '2006-12-27', numero_atto: '296', numero_articolo: '1' };
const eighth: NormaVisitata = { ...first, parte: '701-800' };

const markOn = (norma: NormaVisitata, raw: string, start: number, length: number): Highlight => ({
  id: `${uniqueArticleIdFromNorma(norma)}@${start}`,
  normaKey: buildItemKey(norma),
  articleId: uniqueArticleIdFromNorma(norma),
  rangeSerialized: '',
  text: raw.replace(/\n/g, '').slice(start, start + length),
  color: 'yellow',
  startOffset: start,
});

/** What the reader draws on `norma`'s text: the marks stored under its key and id, as `ArticleTabContent` picks them. */
function drawn(norma: NormaVisitata, raw: string, stored: Highlight[]) {
  const highlights = stored.filter((h) => h.normaKey === buildItemKey(norma) && h.articleId === uniqueArticleIdFromNorma(norma));
  const root = document.createElement('div');
  root.innerHTML = sanitizeHTML(renderArticleHtml({ raw, structure: parseArticleStructure(raw), highlights, annotations: [], signs: true }));
  return {
    text: root.textContent,
    marks: highlights.map((h) => [...root.querySelectorAll(`[data-highlight="${h.id}"]`)].map((el) => el.textContent).join('')),
  };
}

describe('marks on an article in parts', () => {
  // The same offsets on both texts: only the key tells the parts apart.
  const starts = [8, 120, 611, 1500];
  const stored = starts.flatMap((start) => [markOn(first, FIRST_PART, start, 40), markOn(eighth, PART_701_800, start, 40)]);

  it.each([['the first part', first, FIRST_PART], ['commi 701-800', eighth, PART_701_800]] as const)('%s draws its own, each on its words', (_name, norma, raw) => {
    const plain = raw.replace(/\n/g, '');
    const { text, marks } = drawn(norma, raw, stored);
    expect(text).toBe(plain);
    expect(marks).toEqual(starts.map((start) => plain.slice(start, start + 40)));
  });

  it('a mark saved on the article before its parts were entries is on the first part', () => {
    const before: Highlight = { ...markOn(first, FIRST_PART, 611, 40), normaKey: 'legge--296--2006-12-27--1', articleId: '1' };
    expect(drawn(first, FIRST_PART, [before]).marks).toEqual([before.text]);
    expect(drawn(eighth, PART_701_800, [before]).marks).toEqual([]);
  });
});
