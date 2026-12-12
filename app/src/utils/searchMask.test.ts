import { describe, expect, it } from 'vitest';
import { maskHasWords, readExpertSyntax, writeExpertSyntax } from './searchMask';

describe('the expert syntax (G-738)', () => {
  it('reads words, +words, -words and one quoted phrase into the three fields', () => {
    expect(readExpertSyntax('danno +ingiusto -penale "perdita di chance"')).toEqual({
      mask: { tutte: 'danno ingiusto', frase: 'perdita di chance', nessuna: 'penale' },
    });
    expect(readExpertSyntax('-"concorso esterno" usura')).toEqual({ mask: { tutte: 'usura', nessuna: 'concorso esterno' } });
  });

  it('says in words what it cannot send', () => {
    expect(readExpertSyntax('  ')).toEqual({ error: 'Scrivi le parole da cercare.' });
    expect(readExpertSyntax('"danno')).toEqual({ error: 'Una frase tra virgolette non è chiusa.' });
    expect(readExpertSyntax('"a b" "c d"')).toEqual({ error: 'Si può cercare una sola frase esatta alla volta.' });
    expect(readExpertSyntax('-penale')).toEqual({ error: 'Serve almeno una parola da trovare, non solo parole da escludere.' });
  });

  it('writes a mask back as the syntax, and knows when it holds a word to look for', () => {
    expect(writeExpertSyntax({ tutte: 'danno ingiusto', frase: 'perdita di chance', nessuna: 'penale' })).toBe('danno ingiusto "perdita di chance" -penale');
    expect(maskHasWords({ nessuna: 'penale' })).toBe(false);
    expect(maskHasWords({ frase: 'x' })).toBe(true);
  });
});
