import { describe, expect, it } from 'vitest';
import { maskHasWords, readExpertSyntax, writeExpertSyntax } from './searchMask';

describe('the expert syntax (G-738)', () => {
  it('reads words, +words, -words and one quoted phrase into the three fields', () => {
    expect(readExpertSyntax('danno +ingiusto -penale "perdita di chance"')).toEqual({
      mask: { tutte: 'danno ingiusto', frase: 'perdita di chance', nessuna: 'penale' },
    });
    // a «+» before a phrase is the phrase; a lone sign or punctuation is no word
    expect(readExpertSyntax('+"perdita di chance" - danno +')).toEqual({ mask: { tutte: 'danno', frase: 'perdita di chance' } });
  });

  it('reads the quotes Word and the Italian keyboard type as the straight one (the review of #148)', () => {
    expect(readExpertSyntax('“perdita di chance” danno')).toEqual({ mask: { tutte: 'danno', frase: 'perdita di chance' } });
    expect(readExpertSyntax('«danno ingiusto» -penale')).toEqual({ mask: { frase: 'danno ingiusto', nessuna: 'penale' } });
  });

  it('says in words what it cannot send', () => {
    expect(readExpertSyntax('  ')).toEqual({ error: 'Scrivi le parole da cercare.' });
    expect(readExpertSyntax('"danno')).toEqual({ error: 'Una frase tra virgolette non è chiusa.' });
    expect(readExpertSyntax('"a b" "c d"')).toEqual({ error: 'Si può cercare una sola frase esatta alla volta.' });
    expect(readExpertSyntax('-penale')).toEqual({ error: 'Serve almeno una parola da trovare, non solo parole da escludere.' });
    // a phrase is never excluded word by word: that would drop far more than asked
    expect(readExpertSyntax('-"concorso esterno" usura')).toEqual({ error: 'Si escludono solo parole singole: togli le virgolette dopo il «-».' });
    // the sources' limits are said, never cut
    expect(readExpertSyntax(Array.from({ length: 13 }, (_, i) => `parola${i}`).join(' '))).toEqual({ error: 'Al massimo 12 parole e 80 caratteri per campo.' });
  });

  it('writes a mask back as the syntax, and knows when it holds a word to look for', () => {
    expect(writeExpertSyntax({ tutte: 'danno ingiusto', frase: 'perdita di chance', nessuna: 'penale' })).toBe('danno ingiusto "perdita di chance" -penale');
    expect(maskHasWords({ nessuna: 'penale' })).toBe(false);
    expect(maskHasWords({ frase: 'x' })).toBe(true);
  });
});
