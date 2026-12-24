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
  'ult. co.', 'ultimo comma', 'commi 1 e 2', 'co. 1-3', 'e ss.', 'secondo periodo', 'par. 1',];
const ACTS: ReadonlyArray<readonly [string, string, string | undefined, readonly string[]]> = [
  ['c.c.', 'codice civile', undefined, ['2043', '1', '2645-ter']],
  ['cp', 'codice penale', undefined, ['61', '648-ter.1', '612 bis']],
  ['c.p.c.', 'codice di procedura civile', undefined, ['360', '473-bis.12']],
  ['Cost.', 'costituzione', undefined, ['3']],
  ['c.c.i.i.', "codice della crisi d'impresa e dell'insolvenza", undefined, ['2']],
  ['c.p.i.', 'codice della proprietà industriale', undefined, ['7']],
  ['l. 7 agosto 1990, n. 241', 'legge', '241', ['7', '21-octies']],
  ['d.lgs. 231/2001', 'decreto legislativo', '231', ['5']],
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
