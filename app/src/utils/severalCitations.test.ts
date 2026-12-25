/**
 * Words that hold more than one citation open nothing in the browser (25 December 2026): «art. 7 l. 241/1990 e art. 2043
 * c.c.» opened art. 7 of the codice civile. The browser only counts; the server says which citations they are
 * (`services/visualex/tests/test_query_readings.py`).
 */
import { describe, expect, it } from 'vitest';
import { citationsTyped } from './citationParser';
import { readNormQuery, SEVERAL_CITATIONS } from './normQuery';

const SINGLES = [['2043', 'c.c.'], ['575', 'codice penale'], ['360', 'cpc'], ['24', 'Cost.'], ['7', 'l. 241/1990'], ['5', 'd.lgs. 9 aprile 2008, n. 81'], ['5', 'd.lgs. 31/03/1998 n. 80'],
  ['6', 'reg. (UE) 2024/1689'], ['25-bis', 'codice della crisi'], ['94', 'codice appalti'], ['9', 'r.d. n. 12 del 1941'], ['31', 'dpr 380/01'], ['4', 'd.l. 18 ottobre 2012, n. 179'], ['18', 'TUEL']];
const JOINS = [' e ', ', ', '; ', ' ', " in relazione all'", ' o ', ' ex ', ' (', ' / ', ' - ', ' vs '];

describe('two citations', () => {
  it('open nothing, in any order and however joined', () => {
    const opened: string[] = [];
    for (const [a, act] of SINGLES) for (const [b, other] of SINGLES) for (const join of JOINS) {
      if (act === other) continue;
      for (const query of [`art. ${a} ${act}${join}art. ${b} ${other}`, `${act} art. ${a}${join}${other} art. ${b}`, `art. ${a} ${act}${join}${other}`]) {
        const reading = readNormQuery(query);
        if (reading.ready || reading.citation?.act_type || !reading.askServer) opened.push(query);
      }
    }
    expect(opened).toEqual([]);
  });

  it.each(['art. 1129 c.c. (l. 220/2012)', 'art. 80 codice appalti (d.lgs. 56/2017)', 'art. 186 c.d.s. (l. 120/2010)', 'art. 13 GDPR (d.lgs. 196/2003)', 'art. 2086 c.c. (d.lgs. 14/2019)',
    'art. 360 c.p.c. introdotto dal d.l. 83/2012', 'art. 5 tuel (l. 56/2014)', 'art. 80 codice dei contratti pubblici (d.lgs. 50/2016)', 'art. 5 l. 102/2023 c.p.i.', 'artt. 3 Cost. e 14 CEDU',
    'artt. 61 n. 2 e 575 c.p.', 'art. 2043 c.c., art. 2059'])('leaves «%s» to the server, with the words as typed', (query) => {
    expect(readNormQuery(query)).toMatchObject({ citation: null, ready: false, askServer: query });
  });

  it('does not ask the server about a name of the user\'s own, which it does not know', () => {
    const aliases = [{ id: 'a', trigger: 'miocodice', type: 'reference', searchParams: { act_type: 'legge', act_number: '24', date: '2017' } }] as never;
    expect(readNormQuery('art. 7 miocodice e art. 2043 c.c.', aliases)).toMatchObject({ ready: false, askServer: null, refusal: SEVERAL_CITATIONS });
    expect(readNormQuery('art. 7 miocodice', aliases)).toMatchObject({ ready: true, citation: { act_number: '24', article: '7' } });
  });
});

describe('one citation', () => {
  it.each(['art. 2043 c.c.', 'artt. 2043 e 2059 c.c.', '2043 cc', 'cc 2043', 'ex art. 700 c.p.c.', 'art. 61 c.p. c. 1', 'art. 360, primo comma, n. 5, c.p.c.', 'art. 2043 c.c. n. 2', 'art. 7 l. 7 agosto 1990, n. 241',
    'art. 7 l. 241/1990', 'art. 7 l. 19 febbraio 2004 numero 40', 'art. 5 D.Lgs.n. 81/2008', 'art. 2, comma 3, 24/2017 legge', 'art. 5 L.n° 241/1990', 'art. 6 reg. (UE) 2016/679', 'regolamento ue 2016 n. 679 art. 5',
    'art. 38 codice dei contratti pubblici 2006', 'art. 612 bis c.p. comma 3', 'art. 111 Cost., comma 7'])('«%s» opens as before, with nothing asked', (query) => {
    expect(readNormQuery(query)).toMatchObject({ ready: true, askServer: null });
  });
});

describe('the time', () => {
  it.each(['( ', ' ', ', ', '1 e ', 'art. 1, comma 1, ', 'artt. n. 1 ', 'come modificato ', 'c. ', 'c.p. ', 'd.lgs. ', '31/03/', 'n. 1, ', 'codice dei ', 'reg. ', '1-bis ', 'art. 1 c.c. e ', 'primo comma '])('grows with the words: «%s»', (unit) => {
    for (const size of [500, 20_000]) {
      const words = `art. 5 c.c. ${unit.repeat(size)}`.slice(0, size);
      const started = performance.now();
      citationsTyped(words);
      expect(performance.now() - started).toBeLessThan(250);
    }
  });
});
