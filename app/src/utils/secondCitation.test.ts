/** Two whole citations in the words of one search (25 December 2026): refused, never read as one. The same cases as the
 * API's `tests/test_second_citation.py`. */
import { describe, expect, it } from 'vitest';
import { readNormQuery, refusalSentence } from './normQuery';
import { decreeLaw, oneCitation, SEVERAL_CITATIONS } from './secondCitation';

describe('a second whole citation', () => {
  it.each([
    'art. 7 l. 241/1990 e art. 2043 c.c.', 'art. 185 c.p. e 2059 c.c.', 'art. 2043 c.c. nonché 185 c.p.', '2043 c.c. e 2059 c.c.',
    'artt. 73 d.P.R. 9 ottobre 1990, n. 309 e 81 cpv. c.p.', 'art. 117 TUB e 1284, comma 4, c.c.', 'art. 3 Cost. e art. 14 CEDU',
    'D.P.R. n. 309 del 1990, art. 73, comma 5, e art. 81 cpv. c.p.', 'artt. 110 c.p., 216, comma 1, n. 1, e 223 l. fall.',
    'art. 1138 c.c. e art. 5 del regolamento di condominio', 'art. 360 c.p.c. modificato dal d.lgs. 149/2022, art. 366 c.p.c.',
    'art. 9 codice deontologico forense e 1176 c.c.', 'art. 5 d.lgs. 28/2010, come modificato dall\'art. 7 d.lgs. 149/2022, e art. 2 c.c.',
  ])('«%s» is refused with no request, and opens nothing', (query) => {
    expect(oneCitation(query)).toBeNull();
    expect(readNormQuery(query)).toEqual({ citation: null, ready: false, askServer: null, refusal: SEVERAL_CITATIONS });
  });

  it('is said in the same words when the server finds it', () => {
    expect(refusalSentence({ recognized: false, parsed: null, refusal: 'several_citations' })).toBe(SEVERAL_CITATIONS);
  });
});

describe('the act that amends', () => {
  it.each([
    ['art. 18 l. 300/1970 come modificato dall\'art. 1 della l. 92/2012, legge Fornero', 'art. 18 l. 300/1970'],
    ['art. 14 d.lgs. 286/1998, come modificato dall\'art. 2 d.l. 113/2018, l. 132/2018', 'art. 14 d.lgs. 286/1998'],
    ['art. 18 l. 300/1970, modificato dall\'art. 1 l. 92/2012 e poi dal d.lgs. 23/2015', 'art. 18 l. 300/1970'],
    ['art. 337-ter c.c. aggiunto dall\'art. 55 d.lgs. 154/2013', 'art. 337-ter c.c.'],
    ['art. 18 statuto dei lavoratori come modificato dall\'art. 1 l. 92/2012', 'art. 18 statuto dei lavoratori'],
    ['art. 18 St. lav. come modificato dalla l. 92/2012, art. 1, comma 42', 'art. 18 St. lav.'],
    ['art. 628-bis c.p.p. (inserito dall’art. 36, comma primo, del D.lgs. 10 ottobre 2022, n. 150)', 'art. 628-bis c.p.p.'],
    ['art. 4 l. 300/1970 come sostituito dall\'art. 23 d.lgs. 151/2015 e dall\'art. 5 d.lgs. 185/2016', 'art. 4 l. 300/1970'],
    ['art. 360 c.p.c. come modificato dall\'art. 54 d.l. 83/2012, conv. in l. 134/2012', 'art. 360 c.p.c.'],
    ['art. 83 d.l. 18/2020, convertito, con modificazioni, dall\'art. 1 l. 27/2020', 'art. 83 d.l. 18/2020'],
  ])('«%s» is read as «%s»', (query, left) => {
    expect(oneCitation(query)).toBe(left);
    expect(readNormQuery(query)).toEqual(readNormQuery(left));
  });
});

describe('other words', () => {
  it.each([
    'art. 7 l. 241/1990, 1 e 2 comma, legge sul procedimento',
    'art. 7 legge Gelli, 2017, l. 24/2017',
    'art. 41-bis ordinamento penitenziario, art. 41-bis l. 354/1975', 'art. 1129 c.c. come modificato dalla l. 220/2012, art. 9, legge sul condominio',
    'art. 122 codice del consumo, d.lgs. 206/2005, art. 122',
    'art. 7 comma 1 lett. d. l. 241/1990',
    'art. 6 d.lgs. 231/2001 (a norma dell\'art. 11 della l. 300/2000)',
    'art. 29 d.lgs. 2 luglio 2010, n. 104 (Attuazione dell\'articolo 44 della legge 18 giugno 2009, n. 69)',
    'art. 18 d.lgs. 267/2000 a norma dell\'art. 31 l. 265/1999',
    'art. 36 d.lgs. 165/2001 abrogato dall\'art. 1 l. 92/2012',
    'art. 7 l. 300/1970, commi 2 e 3, statuto dei lavoratori',
    'art. 2043 c.c. - art. 2059 c.c.',
    'art. 67 l. fall. (ora art. 166 CCII)',
    'art. 2043 c.c.', 'artt. 2043 e 2059 c.c.', 'art. 360, comma 1, n. 5, c.p.c.', 'art. 7 l. 7 agosto 1990, n. 241',
    'art. 5 d.lgs. 9 aprile 2008, n. 81, comma 2', 'art. 6, par. 1, lett. a) e b), GDPR', 'art. 1129 c.c. (l. 220/2012)',
    'art. 80 codice dei contratti pubblici (d.lgs. 50/2016)', 'art. 360 c.p.c. introdotto dal d.l. 83/2012',
    'art. 3 d.lgs. 23/2015 (Corte cost. 194/2018)', 'violazione dell\'art. 63, comma 2, disp. att. c.c.', 'art. 2043 c.c. e art. 2059',
    'art. 1218 co. 1 e 2043 c.c.', 'art. 5 pippo e art. 7 c.c.', 'statuto dei lavoratori',
  ])('«%s» is left as typed', (query) => expect(oneCitation(query)).toBe(query));

  it.each(['art. 83 D. L. n. 18/2020', 'art. 83 d. l. 17 marzo 2020, n. 18', 'art. 83 d. l. 18/2020'])('«%s» is the decree-law, never the law of that number', (query) => {
    expect(readNormQuery(query)).toMatchObject({ ready: true, citation: { act_type: 'decreto legge', act_number: '18', article: '83' } });
  });

  it.each(['art. 7 r.d. 267/1942 rectius D. L. 34/2020', 'art. 7 c.c. D. L. 34/2020', 'D. L. 34/2020 e r.d. 267/1942, art. 7'])(
    '«%s» holds another act, and is left as typed', (query) => expect(decreeLaw(query)).toBe(query));
});

it.each(['comma 1, 1, ', '1 e ', '1, ', 'art. 1, comma 1, ', 'primo comma ', 'comma primo ', 'lett. a, ', 'codice a ', 'come modificato ', 'conv. con mod. ', 'e ', '( ', ' ', '31 marzo ', 'ss '])(
  'the time does not grow with the ways to split «%s»', (unit) => {
    for (const head of ['art. 5 ', 'art. 5 c.c. ']) {
      const started = performance.now();
      oneCitation(`${(head + unit.repeat(300)).slice(0, 499)}¦`);
      expect(performance.now() - started).toBeLessThan(100);
    }
  });
