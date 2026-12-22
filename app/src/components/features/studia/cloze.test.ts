import { describe, expect, it } from 'vitest';
import { checkCloze, clozePieces, fillCloze, normaliseAnswer, parseCloze, type Cloze } from './cloze';

const ok = (text: string): Cloze => {
  const result = parseCloze(text);
  if (!result.ok) throw new Error(result.error);
  return result.cloze;
};
const error = (text: string): string => {
  const result = parseCloze(text);
  if (result.ok) throw new Error('parsed');
  return result.error;
};

describe('parseCloze', () => {
  it('reads the gaps in order, with their alternatives, trimmed', () => {
    const cloze = ok('La [[ mora ]] del debitore e la [[diffida|costituzione in mora]].');
    expect(cloze.gaps).toEqual([['mora'], ['diffida', 'costituzione in mora']]);
    expect(cloze.parts).toEqual([
      { text: 'La ' }, { gap: ['mora'] }, { text: ' del debitore e la ' }, { gap: ['diffida', 'costituzione in mora'] }, { text: '.' },
    ]);
  });

  it('fills each gap with its first alternative', () => {
    expect(fillCloze(ok('La [[mora]] e la [[diffida|intimazione]].'))).toBe('La mora e la diffida.');
  });

  it('wants one to five gaps', () => {
    expect(error('Nessuna lacuna.')).toBe('Segna almeno una lacuna con [[parola]].');
    expect(ok('[[a]] [[b]] [[c]] [[d]] [[e]]').gaps).toHaveLength(5);
    expect(error('[[a]] [[b]] [[c]] [[d]] [[e]] [[f]]')).toBe('Al massimo 5 lacune per scheda.');
  });

  it('refuses an unclosed, unopened, nested or empty gap', () => {
    expect(error('Una [[lacuna aperta')).toMatch(/senza la sua «\]\]»/);
    expect(error('Una lacuna chiusa]] e basta [[x]]')).toMatch(/senza la sua «\[\[»/);
    expect(error('[[una [[dentro]] l’altra]]')).toBe('Una lacuna non può contenerne un’altra.');
    expect(error('[[]]')).toMatch(/almeno una parola/);
    expect(error('[[a||b]]')).toMatch(/nessuna alternativa è vuota/);
    expect(error('[[ | a]]')).toMatch(/nessuna alternativa è vuota/);
  });

  it('allows four alternatives of 80 characters, no more', () => {
    expect(ok('[[a|b|c|d]]').gaps[0]).toHaveLength(4);
    expect(error('[[a|b|c|d|e]]')).toBe('Una lacuna ha al massimo 4 alternative.');
    expect(ok(`[[${'x'.repeat(80)}]]`).gaps).toHaveLength(1);
    expect(error(`[[${'x'.repeat(81)}]]`)).toMatch(/al massimo 80 caratteri/);
  });

  it('is linear on a hostile text, with no pattern on it', () => {
    const hostile = '[['.repeat(20_000);
    const started = Date.now();
    expect(error(hostile)).toBeTruthy();
    expect(Date.now() - started).toBeLessThan(500);
    const long = `${'a '.repeat(50_000)}[[x]]`;
    expect(ok(long).gaps).toEqual([['x']]);
  });
});

describe('normaliseAnswer', () => {
  it('folds case, spaces, Unicode form and the final punctuation, and keeps the accents', () => {
    expect(normaliseAnswer('  Costituzione   IN\tmora. ')).toBe('costituzione in mora');
    expect(normaliseAnswer('mora;')).toBe('mora');
    expect(normaliseAnswer('mora ?!')).toBe('mora');
    expect(normaliseAnswer('mora.a')).toBe('mora.a');
    expect(normaliseAnswer('perché')).toBe('perché');
    expect(normaliseAnswer('e')).not.toBe(normaliseAnswer('è'));
    expect(normaliseAnswer('...')).toBe('');
  });
});

describe('checkCloze', () => {
  const cloze = ok('La [[mora]] e la [[diffida|intimazione]].');
  it('marks each gap, and is right only when all are', () => {
    expect(checkCloze(cloze, ['Mora', 'intimazione.'])).toEqual({ esatta: true, lacune: [true, true] });
    expect(checkCloze(cloze, ['mora', 'ordine'])).toEqual({ esatta: false, lacune: [true, false] });
  });
  it('counts an empty answer as wrong, and a wrong number of answers as none', () => {
    expect(checkCloze(cloze, ['', ''])).toEqual({ esatta: false, lacune: [false, false] });
    expect(checkCloze(cloze, ['mora'])).toBeNull();
  });
});

describe('clozePieces', () => {
  it('turns every gap into a numbered blank and never keeps its words', () => {
    expect(clozePieces('A [[x|y]] b [[z]].')).toEqual([
      { kind: 'text', text: 'A ' }, { kind: 'gap', index: 0 }, { kind: 'text', text: ' b ' }, { kind: 'gap', index: 1 }, { kind: 'text', text: '.' },
    ]);
  });
  it('is lenient while the author types: an unclosed gap stays text, a closed one is a blank', () => {
    expect(clozePieces('A [[x]] b [[z')).toEqual([{ kind: 'text', text: 'A ' }, { kind: 'gap', index: 0 }, { kind: 'text', text: ' b [[z' }]);
    expect(clozePieces('Nessuna')).toEqual([{ kind: 'text', text: 'Nessuna' }]);
    expect(clozePieces('')).toEqual([]);
  });
});
