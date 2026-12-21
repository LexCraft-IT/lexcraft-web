import { describe, expect, it } from 'vitest';
import { counterWords, groupedNumber } from './characterCount';

const memoria = { actType: 'memoria', characters: 50000, applies: 'yes' } as const;

describe('counterWords — the editor\'s counter against D.M. 110/2023', () => {
  it('draws nothing until the count and the kind of act are there', () => {
    expect(counterWords(null, memoria)).toBeNull();
    expect(counterWords(undefined, memoria)).toBeNull();
    expect(counterWords(17840, null)).toBeNull();
    expect(counterWords(17840, undefined)).toBeNull();
    expect(counterWords(Number.NaN, memoria)).toBeNull();
    expect(counterWords(17840, { ...memoria, characters: 0 })).toBeNull();
  });

  it('says the count of the limit, the decree and what is left to the lawyer', () => {
    const words = counterWords(17840, memoria);
    expect(words).toMatchObject({ tone: 'plain', count: '17.840', after: ' di 50.000 caratteri', full: 36, said: '' });
    expect(words?.notes).toEqual(['D.M. 110/2023, processo civile', 'escluse le parti dell’art. 4, da sottrarre']);
    expect(words?.title).toBe('Memoria o altro atto: 17.840 di 50.000 caratteri, spazi esclusi (art. 3 D.M. 7 agosto 2023, n. 110).');
  });

  it('each kind of act has its number and its name', () => {
    expect(counterWords(100, { actType: 'atto-introduttivo', characters: 80000, applies: 'yes' })?.title).toMatch(/^Atto introduttivo o conclusionale: 100 di 80\.000 caratteri/);
    expect(counterWords(100, { actType: 'note-127-ter', characters: 10000, applies: 'yes' })?.title).toMatch(/^Note scritte ex art\. 127-ter: 100 di 10\.000 caratteri/);
  });

  it('warns from nine tenths of the limit, the limit itself included', () => {
    expect(counterWords(44999, memoria)?.tone).toBe('plain');
    expect(counterWords(45000, memoria)).toMatchObject({ tone: 'near', full: 90, said: 'Vicino al limite di 50.000 caratteri.' });
    expect(counterWords(50000, memoria)).toMatchObject({ tone: 'near', full: 100 });
  });

  it('over the limit says by how much and points to art. 5, with no count in what is read aloud', () => {
    const words = counterWords(52310, memoria);
    expect(words).toMatchObject({ tone: 'over', count: '52.310', after: ' di 50.000 caratteri', full: 100 });
    expect(words?.notes[0]).toBe('2.310 oltre il limite: per il superamento vedi l’art. 5');
    expect(words?.notes).toContain('escluse le parti dell’art. 4, da sottrarre');
    expect(words?.said).toBe('Oltre il limite di 50.000 caratteri. Per il superamento vedi l’art. 5 del decreto.');
    expect(counterWords(50001, memoria)?.tone).toBe('over');
  });

  it('with no value of the case the limit is only a reference, whatever the count', () => {
    const words = counterWords(61000, { ...memoria, applies: 'unknown' });
    expect(words).toMatchObject({ tone: 'reference', count: '61.000', after: ' caratteri', full: 100, said: '' });
    expect(words?.notes[0]).toBe('Valore della causa non indicato: 50.000 è solo un riferimento');
    expect(words?.notes).toContain('D.M. 110/2023, processo civile');
  });

  it('where the limit does not apply it says why and draws no line', () => {
    expect(counterWords(61000, { ...memoria, applies: 'no' })).toMatchObject({
      tone: 'off', count: '61.000', after: ' caratteri', full: null, notes: ['Il limite non si applica: causa di valore non inferiore a 500.000 euro'],
    });
  });

  it('groups the thousands of a four-digit number too', () => {
    expect(groupedNumber(9999)).toBe('9.999');
    expect(groupedNumber(0)).toBe('0');
  });
});
