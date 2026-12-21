import { describe, expect, it } from 'vitest';
import { howManyWord, splitHomonyms } from './homonyms';

describe('splitHomonyms', () => {
  it('says the shared parts once and keeps for each what tells it apart, its ECLI aside', () => {
    const { common, differing, ecli } = splitHomonyms([
      'C.G.A.R.S. · Sezione giurisdizionale · Sentenza n. 100/2024 · depositata il 12 febbraio 2024 · ECLI:IT:CGARS:2024:100SENT',
      'C.G.A.R.S. · Sezione giurisdizionale · Ordinanza cautelare n. 100/2024 · depositata il 3 marzo 2024 · ECLI:IT:CGARS:2024:100ORD',
    ]);
    expect(common).toEqual(['C.G.A.R.S.', 'Sezione giurisdizionale']);
    expect(differing).toEqual([
      ['Sentenza n. 100/2024', 'depositata il 12 febbraio 2024'],
      ['Ordinanza cautelare n. 100/2024', 'depositata il 3 marzo 2024'],
    ]);
    expect(ecli).toEqual(['ECLI:IT:CGARS:2024:100SENT', 'ECLI:IT:CGARS:2024:100ORD']);
  });

  it('keeps a part only one heading has', () => {
    expect(splitHomonyms(['A · B', 'A · B · C']).differing).toEqual([[], ['C']]);
  });

  it('counts in words', () => {
    expect(howManyWord(2)).toBe('Due');
    expect(howManyWord(9)).toBe('9');
  });
});
