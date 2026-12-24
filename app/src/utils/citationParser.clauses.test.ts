import { describe, expect, it } from 'vitest';
import { parseLegalCitation } from './citationParser';

/**
 * No way of citing opens another article (24 December 2026): «art. 2043, 1° comma c.c.» opened artt. 2043 and 1, «61 n. 2
 * c.p.» art. 2, «art. 2 c.c.i.i.» the codice civile. Every clause lawyers write, in every order, beside a code and a dated
 * act: the article read is the one written, and so is the act. The core holds its search to the same table
 * (services/visualex/tests/test_clause_never_the_article.py).
 */
const CLAUSES = ['', 'n. 2', 'n 5', 'nn. 1 e 2', 'nn. 3) e 5)', 'n. 4-bis', 'n. 5.1', 'lett. a)', 'lettera b)', 'co. 1', 'co.1', 'comma 1', 'c. 1', '1° comma', '2° co.', '1 comma',
  'II co.', 'primo comma', 'terzo comma n. 2', 'comma 2, lett. b)', 'co. 1 n. 3', 'comma 1, lett. a), n. 2', 'cpv.', 'co. 1 cpv', 'comma 1-bis', 'comma 2 bis',
  'ult. co.', 'ultimo comma', 'commi 1 e 2', 'co. 1-3', 'c. 4 e 5', 'c. 4-7', 'commi 1180 e 1181', 'commi 1180-1185', 'commi 773, 774 e 1180', '2° periodo', '2° capoverso', '1° e 2° comma', 'n. 8 bis', 'e ss.', 'secondo periodo', 'par. 1',];
const ACTS: ReadonlyArray<readonly [string, string, string | undefined, readonly string[]]> = [
  ['c.c.', 'codice civile', undefined, ['2043', '1', '2645-ter']],
  ['cp', 'codice penale', undefined, ['61', '648-ter.1', '612 bis']],
  ['c.p.c.', 'codice di procedura civile', undefined, ['360', '473-bis.12']],
  ['Cost.', 'costituzione', undefined, ['3']],
  ['c.c.i.i.', "codice della crisi d'impresa e dell'insolvenza", undefined, ['2']],
  ['c.p.i.', 'codice della proprietà industriale', undefined, ['7']],
  ['l. 7 agosto 1990, n. 241', 'legge', '241', ['7', '21-octies']],
  ['d.lgs. 231/2001', 'decreto legislativo', '231', ['5']],
  // a number of one or two digits, which a point of the article also has
  ['d.lgs. 9 aprile 2008, n. 81', 'decreto legislativo', '81', ['5', '14-bis']],
  ['L.n. 24/2017', 'legge', '24', ['7']],
];
const WITH_ART = ['art. A Q C', 'art. A, Q C', 'ex art. A Q C', 'art. A Q del C', 'C art. A Q', 'C, art. A, Q', 'art. A C Q', 'art. A C, Q', 'Q art. A C', "Q dell'art. A C"];
const BARE = ['A Q C', 'A, Q C', 'ex A Q C', 'C A Q', 'A C Q'];

describe('a clause is never the article', () => {
  it.each(ACTS)('%s', (written, act, number, articles) => {
    const wrong: string[] = [];
    for (const article of articles) for (const clause of CLAUSES) for (const form of [...WITH_ART, ...(number ? [] : BARE)]) {
      const query = form.replace(/[AQC]/g, (x) => ({ A: article, Q: clause, C: written })[x] ?? x).replace(/ ,/g, ',').trim();
      const read = parseLegalCitation(query);
      // «art. 3 Cost. n. 1» may be a legge costituzionale: refused, never guessed
      if (act === 'costituzione' && read === null) continue;
      if (read?.article !== article.replace(' ', '-') || read.act_type !== act || read.act_number !== number) {
        wrong.push(`${query} → ${read?.act_type} ${read?.act_number ?? ''} art. ${read?.article}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('what the table above does not make (the review of 24 December 2026)', () => {
  it.each([
    ['l. 8 marzo 2017, n. 24, art. 7, comma 1', 'legge', '24', '7'], ['r.d. 30 gennaio 1941, n. 12, art. 5', 'regio decreto', '12', '5'],
    ['d.lgs. 2008 n. 81 art. 5', 'decreto legislativo', '81', '5'], ['d.lgs. 24 febbraio 1998, n. 58, artt. 1 e 2', 'decreto legislativo', '58', '1,2'],
    ['art. 5 D.Lgs.n. 81/2008', 'decreto legislativo', '81', '5'], ['art. 1 d.lgs.lgt.n. 5/1945', 'decreto legislativo luogotenenziale', '5', '1'],
    ['art. 5 d.lgs. 136/2024 (correttivo codice della crisi)', 'decreto legislativo', '136', '5'], ['art. 5 d.lgs. 136/2024 c.c.i.i.', 'decreto legislativo', '136', '5'],
    ['art. 15 d.lgs. 17 giugno 2022, n. 83, codice della crisi', 'decreto legislativo', '83', '15'], ['art. 2 d.l. 118/2021 codice della crisi', 'decreto legge', '118', '2'],
    // the amending act's number stays beside the code, whose address does not use it
    ["art. 25-bis codice della crisi d'impresa e dell'insolvenza, come modificato dal d.lgs. 136/2024", "codice della crisi d'impresa e dell'insolvenza", '136', '25-bis'],
    ['art. 5 d.lgs. correttivo 136/2024 codice della crisi', 'decreto legislativo', '136', '5'], ['art. 7 c.p.c.c. 2', 'codice di procedura civile', undefined, '7'],
    ['art. 80 d.lgs. 50/2016 codice dei contratti pubblici', 'decreto legislativo', '50', '80'], ['art. 80 codice dei contratti pubblici (d.lgs. 50/2016)', 'decreto legislativo', '50', '80'],
    ['art. 80 codice dei contratti pubblici del 2016, comma 5', 'decreto legislativo', '50', '80'], ['art. 38 codice dei contratti pubblici 2006', 'decreto legislativo', '163', '38'],
    ['art. 5 d.lgs. 209/2024 correttivo codice dei contratti pubblici', 'decreto legislativo', '209', '5'], ['art. 94 codice dei contratti pubblici', 'codice dei contratti pubblici', undefined, '94'],
    ['art. 1°, 2° comma, l. 604/1966', 'legge', '604', '1'], ['art. 5, 1°, 2° e 3° comma c.c.', 'codice civile', undefined, '5'], ['art. 5, 2° e 3° c., c.c.', 'codice civile', undefined, '5'],
    ['art. 2, comma 3, 24/2017 legge', 'legge', '24', '2'], ['art. 5 comma 1, 2043 c.c.', 'codice civile', undefined, '5'],
    ['art. 18 c. 4 e 5 l. 300/1970', 'legge', '300', '18'], ['art. 10, 2° c., cost.', 'costituzione', undefined, '10'],
  ])('%s', (query, act_type, act_number, article) => {
    const read = parseLegalCitation(query);
    expect([read?.act_type, read?.act_number, read?.article]).toEqual([act_type, act_number, article]);
  });

  it.each(['art. 3 l.c. 3/2001', 'art. 7 l.c. 1 del 2012'])('never the ordinary law for «%s»', (query) => {
    expect(parseLegalCitation(query)?.act_type).not.toBe('legge');
  });

  it.each(['cost. n. 1, art. 3', 'art. unico comma 2 l. 5/1990', 'l. 5/1990 art. unico comma 3', 'art. I comma 2 l. 5/1990', 'art. primo comma 2 cost'])(
    'opens no article for «%s»', (query) => { expect(parseLegalCitation(query)?.article).toBeUndefined(); });

  it('takes the longer of two names of a lawyer\'s that open alike', () => {
    const names = [['a', 'cod', '1'], ['b', 'cod co', '24']].map(([id, trigger, act_number]) => ({ id, trigger, type: 'reference', searchParams: { act_type: 'legge', act_number, date: '2017' } })) as never;
    expect(parseLegalCitation('cod co 7', names)).toMatchObject({ aliasId: 'b', act_number: '24', article: '7' });
  });

  it('leaves a lawyer\'s own names alone', () => {
    const alias = (trigger: string) => [{ id: 'a', trigger, type: 'reference', searchParams: { act_type: 'legge', act_number: '24', date: '2017' } }] as never;
    for (const [trigger, query] of [['co', 'co 7'], ['co', '7 co'], ['cod co', 'cod co 7'], ['nn', 'art. 7 nn'], ['n 24', 'n 24 art. 7'], ['legge n. 24', 'legge n. 24, art. 7']]) {
      expect(parseLegalCitation(query, alias(trigger))).toMatchObject({ act_number: '24', article: '7' });
    }
  });
});
