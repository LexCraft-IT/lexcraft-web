/** A code's name and an act with its number side by side in a text (24 December 2026): the link goes to the version the
 * number says, and in doubt there is none. The API's twin: `tests/test_act_beside_name.py`; the search bar:
 * `severalCitations.test.ts`. */
import { describe, expect, it } from 'vitest';
import { extractCitations } from './citationMatcher';

const read = (text: string) => extractCitations(text).map(({ parsed: p }) => [p.act_type, p.act_number, p.date, p.article].filter(Boolean).join(' '));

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
    ['art. 1129 c.c. (l. 220/2012)', ['codice civile 1129']],
    ['art. 80 del codice dei contratti pubblici (d.lgs. 56/2017)', []],
    ['art. 1129 c.c. (come modificato dalla l. 220/2012)', ['codice civile 1129']],
    ['art. 2043 c.c., l. 241/1990', ['codice civile 2043']],
    ['art. 80 del codice dei contratti pubblici (approvato con d.lgs. n. 50/2016)', ['decreto legislativo 50 2016 80']],
    ['art. 80 del codice dei contratti pubblici, nel testo di cui al d.lgs. 50/2016', ['decreto legislativo 50 2016 80']],
    ['art. 80 del codice dei contratti pubblici [d.lgs. 50/2016]', ['decreto legislativo 50 2016 80']],
    ['art. 80 del codice dei contratti pubblici, come modificato dal d.lgs. 56/2017', []],
    ['art. 80 del codice dei contratti pubblici, modificato con d.lgs. 56/2017', []],
    ['art. 186 del codice della strada (l. 120/2010)', ['codice della strada 186']],
  ])('«%s»', (text, expected) => expect(read(text)).toEqual(expected));

  it('never gives the old act the article of the new code', () => {
    expect(read("L'art. 94 del codice dei contratti pubblici (d.lgs. 50/2016, art. 80)")).not.toContain('decreto legislativo 50 2016 94');
  });
});
