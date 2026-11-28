import { describe, expect, it } from 'vitest';
import { CC_RD, L24, article } from '../../../utils/__fixtures__/savedWorkspaces';
import { articleChips } from './chipLabels';

const labels = (chips: ReturnType<typeof articleChips>) => chips.map((c) => c.label);

describe('articleChips', () => {
  it('chips with different numbers read as before, in the order given', () => {
    const chips = articleChips([article(L24, '7'), article(L24, '5'), article(L24, '9', { allegato: 'A' })]);
    expect(labels(chips)).toEqual(['7', '5', 'All. A 9']);
    expect(chips.every((c) => c.full === undefined)).toBe(true);
  });

  it('a code\'s art. 1 and the decree\'s art. 1: «Disp. 1» and «1», the decree first, each named in full', () => {
    const chips = articleChips([article(CC_RD, '1', { allegato: '2' }), article(CC_RD, '2', { allegato: '2' }), article(CC_RD, '1')]);
    expect(labels(chips)).toEqual(['Disp. 1', '1', '2']);
    expect(chips[0].full).toBe('Articolo 1 del dispositivo (senza allegato)');
    expect(chips[1].full).toBe('Articolo 1 dell\'Allegato 2');
    // The article that does not collide keeps its plain chip.
    expect(chips[2].full).toBeUndefined();
  });

  it('with the same number in several annexes the chip says its annex', () => {
    const chips = articleChips([article(CC_RD, '1', { allegato: '3' }), article(CC_RD, '1', { allegato: '2' }), article(CC_RD, '1')]);
    expect(labels(chips)).toEqual(['Disp. 1', 'All. 2 · 1', 'All. 3 · 1']);
    expect(chips.map((c) => c.full)).toEqual([
      'Articolo 1 del dispositivo (senza allegato)',
      'Articolo 1 dell\'Allegato 2',
      'Articolo 1 dell\'Allegato 3',
    ]);
  });

  it('the annexes\' articles are in numeric order, not as text', () => {
    const chips = articleChips([article(CC_RD, '10', { allegato: '2' }), article(CC_RD, '2', { allegato: '2' }), article(CC_RD, '10'), article(CC_RD, '2')]);
    expect(chips.map((c) => `${c.article.norma_data.allegato ?? ''}:${c.article.norma_data.numero_articolo}`)).toEqual([':2', ':10', '2:2', '2:10']);
  });
});
