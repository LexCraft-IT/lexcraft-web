/** Two whole citations in the words of one search (25 December 2026): refused, never read as one. The same cases as the
 * API's `tests/test_second_citation.py`. */
import { describe, expect, it } from 'vitest';
import { readNormQuery, refusalSentence } from './normQuery';
import { decreeLaw, SEVERAL_CITATIONS, twoCitations } from './secondCitation';

describe('a second whole citation', () => {
  it.each([
    'art. 7 l. 241/1990 e art. 2043 c.c.', 'art. 185 c.p. e 2059 c.c.', 'art. 2043 c.c. nonché 185 c.p.', '2043 c.c. e 2059 c.c.',
    'artt. 73 d.P.R. 9 ottobre 1990, n. 309 e 81 cpv. c.p.', 'art. 117 TUB e 1284, comma 4, c.c.', 'legge 7 agosto 1990, n. 241, art. 7 e art. 2043 c.c.', 'statuto dei lavoratori, art. 18 e art. 2119 c.c.',
    'art. 3 Cost. e art. 14 CEDU',
    'D.P.R. n. 309 del 1990, art. 73, comma 5, e art. 81 cpv. c.p.', 'art. 7 l. 241/1990, e l\'art. 2043 c.c.',
    'legge fallimentare, art. 67 e art. 2901 c.c.', 'ordinamento penitenziario, art. 4-bis e art. 416-bis c.p.',
    'art. 9 codice deontologico forense e 1176 c.c.',
    // joined by a comma or a semicolon
    'art. 7 l. 241/1990 e s.m.i., art. 2043 c.c.', 'art. 18 st. lav. (l. 300/1970), art. 2119 c.c.', 'art. 33 cod. cons., art. 1341 c.c.', 'art. 2-bis l. 241/1990, 30 e 133 c.p.a.', 
    'art. 7 l. 241/1990, art. 2043 c.c.', 'art. 7 l. 241/1990; art. 2043 c.c.', 'art. 2043 c.c., art. 7 l. 241/1990', 'art. 2043 c.c., 185 c.p.', 'art. 2043 c.c., 7 l. 241/1990', 'art. 2043 c.c., 18 statuto dei lavoratori', '2043 c.c., 185 c.p.', 'art. 2043 c.c., art. 33 codice del consumo', 'art. 2043 c.c., art. 2059 c.c., art. 185 c.p.', 'art. 7 l. 241/1990; art. 7 c.d.s.', 'c.c., art. 2043, c.p., art. 185', 'art. 83 d.l. 18/2020, conv. in l. 27/2020, art. 2043 c.c.', 'artt. 115 e 116 c.p.c., art. 2697 c.c.', 'art. 18 st. lav., l\'art. 2119 c.c.',
  ])('«%s» is refused with no request, and opens nothing', (query) => {
    expect(twoCitations(query)).toBe(true);
    expect(readNormQuery(query)).toEqual({ citation: null, ready: false, askServer: null, refusal: SEVERAL_CITATIONS });
  });

  it('is said in the same words when the server finds it', () => {
    expect(refusalSentence({ recognized: false, parsed: null, refusal: 'several_citations' })).toBe(SEVERAL_CITATIONS);
  });
});

describe('other words', () => {
  it.each([
    'GDPR, art. 13 e art. 14 reg. UE 2016/679', 'efficacia del CCNL, art. 2070 e art. 2077 c.c.', 'responsabilità di tutti, art. 2055 e art. 2043 c.c.',
    'statuto del contribuente art. 6-bis e art. 7 l. 212/2000', 'TUB art. 117 e art. 119 d.lgs. 385/1993', 'legge Pinto art. 2 e art. 4 l. 89/2001',
    'art. 1351 contratto preliminare e art. 2932 c.c.', 'art. 1321 contratto e 1325 c.c.', 'art. 1138 regolamento di condominio e art. 1129 c.c.', 'art. 2328 statuto e art. 2380 c.c.',
    'art. 19 contratto a termine e art. 21 d.lgs. 81/2015', 'codice disciplinare, art. 7 e art. 18 l. 300/1970', 'codice di comportamento, art. 54 e art. 55 d.lgs. 165/2001', 'art. 1138 c.c. e art. 5 del regolamento di condominio',
    'art. 7 l. 241/1990 o art. 2043 c.c.',
    // a comma beside the same act, the same article, or the law of the first
    'art. 115 c.p.c., art. 116 c.p.c. e art. 132 c.p.c.', 'art. 7 l. 241/1990, art. 8 l. 241/1990 e art. 10 l. 241/1990', 'art. 117 TUB, d.lgs. 385/1993, art. 118', 'art. 186 c.d.s., art. 187 codice della strada', 'art. 18 d.lgs. 81/2008, d.lgs. 106/2009, art. 13', 'art. 2 l. 89/2001, 1 bis, 1 ter legge Pinto', 'art. 2 l. 90/1990, art. 3 l. 90/1990', 
    'art. 7 l. 241/1990, art. 7 c.d.s.', 'art. 2043 c.c., art. 2059 c.c.', 'art. 2043 codice civile; art. 2059 c.c.', 'art. 2043 c.c., 2059 c.c.', 'art. 7 l. 241/1990, 8 l. 241/1990', 'art. 7 legge 7 agosto 1990, n. 241, art. 8 l. 241/1990', 'TUB art. 117, art. 119 d.lgs. 385/1993', 'art. 10 d.l. 76/2020, l. 120/2020, art. 1', 'art. 33 codice del consumo, d.lgs. 206/2005, art. 34', 'art. 1284 c.c., 4 c. c.c.', 'art. 83 d.l. 18/2020 conv. in l. 27/2020 e 103 d.l. 18/2020',
    'violazione di legge, art. 3 e art. 7 l. 241/1990', 'contratto a termine art. 19 e art. 21 d.lgs. 81/2015', 'regolamento di competenza, art. 42 e art. 47 c.p.c.',
    'art. 31 d.P.R. 380/2001, 2 e 3 co., T.U. edilizia', 'art. 18 l. 300/1970 come modificato dalla legge Fornero, art. 1 l. 92/2012',
    'art. 73 d.P.R. 309/1990, come modificato dagli artt. 4-bis d.l. 272/2005 e 2 d.l. 146/2013',
    'art. 18 l. 300/1970 come modificato dall\'art. 1 della l. 92/2012, legge Fornero',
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
  ])('«%s» is no second citation', (query) => expect(twoCitations(query)).toBe(false));

  it.each(['art. 83 D. L. n. 18/2020', 'art. 83 d. l. 17 marzo 2020, n. 18', 'art. 83 d. l. 18/2020'])('«%s» is the decree-law, never the law of that number', (query) => {
    expect(readNormQuery(query)).toMatchObject({ ready: true, citation: { act_type: 'decreto legge', act_number: '18', article: '83' } });
  });

  it.each(['art. 7 comma 1 lett. d. l. 241/1990', 'art. 21 comma 2 lettere c. e d. l. 104/1992', 'art. 7 comma 1 lett. a) e d. l. 241/1990', 'art. 2, punto d. l. 241/1990',
    'art. 2 let. d. l. 241/1990', 'art. 7 co 1, a) e d. l. 241/1990', 'art. 7, c. 1, a) e d. l. 241/1990', 'art. 7 r.d. 267/1942 rectius D. L. 34/2020', 'art. 7 c.c. D. L. 34/2020', 'D. L. 34/2020 e r.d. 267/1942, art. 7'])(
    '«%s» holds the letter d or another act, and is left as typed', (query) => expect(decreeLaw(query)).toBe(query));
});

it.each(['comma 1, 1, ', '1 e ', '1, ', 'art. 1, comma 1, ', 'primo comma ', 'comma primo ', 'lett. a, ', 'codice a ', 'come modificato ', 'conv. con mod. ', 'e ', '( ', ' ', '31 marzo ', 'ss ', ', art. 1 c.c.', ', 1 c.c.'])(
  'the time does not grow with the ways to split «%s»', (unit) => {
    for (const head of ['art. 5 ', 'art. 5 c.c. ']) {
      const started = performance.now();
      twoCitations(`${(head + unit.repeat(300)).slice(0, 499)}¦`);
      expect(performance.now() - started).toBeLessThan(100);
    }
  });
