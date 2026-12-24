/** A code's name and an act with its number side by side (24 December 2026): a name that has meant several acts gives way
 * to the version written with it, one that means a single act stands; the bar leaves the doubt to the server, which says
 * what it read or asks. The API's twin: `tests/test_act_beside_name.py`. */
import { describe, expect, it } from 'vitest';
import { extractCitations } from './citationMatcher';
import { isSearchReady, parseLegalCitation } from './citationParser';
import { CODES_TABLE } from './sources/actTypes';

const read = (text: string) => extractCitations(text).map(({ parsed: p }) => [p.act_type, p.act_number, p.date, p.article].filter(Boolean).join(' '));
const bar = (text: string) => { const p = parseLegalCitation(text); return isSearchReady(p) ? [p?.act_type, p?.act_number, p?.date?.slice(0, 4), p?.article].filter(Boolean).join(' ') : 'server'; };

describe('the search bar', () => {
  it.each(['art. 5 {n} ({a})', 'art. 5 {n} {a}', 'art. 5 {n}, {a}'])('«%s»: another act beside a code is the server’s to read', (form) => {
    // Long titles nobody types, read as the numbered act.
    const typed = Object.keys(CODES_TABLE).filter((name) => !/penali militari|nuovo codice della strada/.test(name));
    for (const name of typed) for (const act of ['d.lgs. 101/2018', 'l. 220/2012']) {
      // Never the law that amended it, and never the code with the number of another act.
      expect(bar(form.replace('{a}', act).replace('{n}', name)), `${name} ${act}`).toBe('server');
    }
  });

  it.each([
    ['art. 80 codice dei contratti pubblici (d.lgs. 50/2016)', 'decreto legislativo 50 2016 80'],
    ['art. 80 d.lgs. 50/2016 codice dei contratti pubblici', 'decreto legislativo 50 2016 80'],
    ['art. 13 codice privacy (l. 675/1996)', 'legge 675 1996 13'],
    ['art. 5 d.lgs. 136/2024 (correttivo codice della crisi)', 'decreto legislativo 136 2024 5'],
    ['art. 5 l. 220/2012 c.c.', 'legge 220 2012 5'],
    ['art. 1129 c.c. (l. 220/2012)', 'server'],
    ['art. 117 TUB (d.lgs. 72/2016)', 'server'],
    ['art. 21 TUF d.lgs. 129/2017', 'server'],
    ['art. 1129 c.c. modificato dalla l. 220/2012', 'codice civile 1129'],
    ['art. 366, comma 1, n. 6 c.p.c., come novellato dal d.lgs. n. 149 del 2022', 'server'],
    ['art. 94 codice dei contratti pubblici', 'codice dei contratti pubblici 94'],
  ])('«%s» → %s', (query, expected) => expect(bar(query)).toBe(expected));

  it('keeps the code beside its own decree, and the day written in full', () => {
    for (const query of ['art. 94 codice dei contratti pubblici (d.lgs. 36/2023)', 'art. 94 d.lgs. 36/2023 codice dei contratti pubblici']) {
      expect(parseLegalCitation(query)?.act_type, query).toBe('codice dei contratti pubblici');
    }
    expect(parseLegalCitation('art. 5 d.lgs. 13 settembre 2024, n. 136, codice della crisi')?.date).toBe('2024-09-13');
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
    ['art. 1129 c.c. (l. 220/2012)', ['codice civile 1129']],
    ['art. 80 del codice dei contratti pubblici (d.lgs. 56/2017)', []],
    ['art. 1129 c.c. (come modificato dalla l. 220/2012)', ['codice civile 1129']],
    ['art. 2043 c.c., l. 241/1990', ['codice civile 2043']],
  ])('«%s»', (text, expected) => expect(read(text)).toEqual(expected));
});
