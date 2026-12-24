/** An act written with type, number and year wins over a code's name beside it; where the two contradict each other the
 * code never opens in silence (24 December 2026). The API's twin: `tests/test_act_beside_name.py`. */
import { describe, expect, it } from 'vitest';
import { extractCitations } from './citationMatcher';
import { isSearchReady, parseLegalCitation } from './citationParser';
import { CODES_TABLE } from './sources/actTypes';

const CODES = Object.keys(CODES_TABLE);
const read = (text: string) => extractCitations(text).map(({ parsed: p }) => [p.act_type, p.act_number, p.date, p.article].filter(Boolean).join(' '));

describe('the search bar', () => {
  it.each(['art. 5 {a} {n}', 'art. 5 {n} ({a})', 'art. 5 {n} {a}', 'art. 5 {n}, {a}'])('«%s»: no code opens for another act', (form) => {
    for (const name of CODES) for (const [act, number, year] of [['d.lgs. 101/2018', '101', '2018'], ['l. 220/2012', '220', '2012']]) {
      const query = form.replace('{a}', act).replace('{n}', name);
      const parsed = parseLegalCitation(query);
      if (isSearchReady(parsed)) expect([parsed?.act_type === name, parsed?.act_number, parsed?.date], query).toEqual([false, number, year]);
    }
  });

  it('keeps the code with its own decree, and the code amended by another', () => {
    for (const query of ['art. 94 codice dei contratti pubblici (d.lgs. 36/2023)', 'art. 94 d.lgs. 36/2023 codice dei contratti pubblici', 'art. 94 codice dei contratti pubblici, come modificato dal d.lgs. 209/2024']) {
      expect(parseLegalCitation(query)?.act_type, query).toBe('codice dei contratti pubblici');
    }
    expect(parseLegalCitation('art. 25-bis CCII (mod. d.lgs. 136/2024)')?.act_type).toBe("codice della crisi d'impresa e dell'insolvenza");
    expect(parseLegalCitation('art. 5 d.lgs. 13 settembre 2024, n. 136, codice della crisi')?.date).toBe('2024-09-13');
    expect(parseLegalCitation('art. 1129 c.c. modificato dalla l. 220/2012')?.act_type).toBe('codice civile');
  });
});

describe('the links in a text', () => {
  it.each([
    ['l’art. 80 del codice dei contratti pubblici (d.lgs. 18 aprile 2016, n. 50)', ['decreto legislativo 50 2016 80']],
    ['art. 80 codice dei contratti pubblici di cui al d.lgs. 50/2016', ['decreto legislativo 50 2016 80']],
    ['art. 80, comma 5, del codice dei contratti pubblici, d.lgs. n. 50 del 2016', ['decreto legislativo 50 2016 80']],
    ['art. 80 del codice dei contratti pubblici 50/2016', ['decreto legislativo 50 2016 80']],
    ['artt. 80 e 83 del codice dei contratti pubblici (d.lgs. 50/2016)', ['decreto legislativo 50 2016 80', 'decreto legislativo 50 2016 83']],
    ['art. 38 del codice dei contratti pubblici (d.lgs. 163/2006)', ['decreto legislativo 163 2006 38']],
    ['art. 94 del codice dei contratti pubblici (d.lgs. 36/2023)', ['codice dei contratti pubblici 94']],
    ['art. 2043 c.c. (r.d. 16 marzo 1942, n. 262)', ['codice civile 2043']],
    ['art. 1129 c.c. (l. 220/2012)', []],
    ['art. 1129 c.c. (come modificato dalla l. 220/2012)', ['codice civile 1129']],
    ['art. 2043 c.c., l. 241/1990', ['codice civile 2043']],
  ])('«%s»', (text, expected) => expect(read(text)).toEqual(expected));
});
