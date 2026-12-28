/** A code's name beside the number or the year of an act it meant before: that act, or a question to the server, never the
 * code in force in silence. The same cases as the API's `tests/test_code_versions.py`. */
import { describe, expect, it } from 'vitest';
import { formerCode } from './codeVersions';
import { readNormQuery } from './normQuery';

describe('a code\'s name with a number or a year beside it', () => {
  it.each([
    ['art. 80 vecchio codice appalti del 2016', '50', '2016'],
    ['art. 80 vecchio codice appalti n. 50 del 2016', '50', '2016'],
    ['art. 80 vecchio codice degli appalti n. 50 del 2016', '50', '2016'],
    ['art. 80 vecchio codice dei contratti pubblici (d.lgs. 50/2016)', '50', '2016'],
    ['art. 80 codice dei contratti pubblici, d.lgs. 18 aprile 2016, n. 50', '50', '2016'],
    ['art. 80 d.lgs. 50/2016 (codice dei contratti pubblici)', '50', '2016'],
    ['d.lgs. 163/2006, art. 38, codice dei contratti pubblici', '163', '2006'],
    ['art. 38 vecchio codice dei contratti pubblici del 2006', '163', '2006'],
    ['art. 80 codice dei contratti pubblici (d.lgs. 50/2016, come modificato dal d.lgs. 56/2017)', '50', '2016'],
    ['art. 13 codice della privacy (l. 675/1996)', '675', '1996'],
    ['art. 102 vecchio codice della strada del 1959', '393', '1959'],
  ])('«%s» opens the act %s of %s', (query, number, year) => {
    const { ready, citation } = readNormQuery(query);
    expect({ ready, number: citation?.act_number, year: citation?.date }).toEqual({ ready: true, number, year });
    expect(citation?.act_type).toMatch(/^(decreto legislativo|legge|decreto del presidente della repubblica)$/);
  });

  it.each([
    'art. 80 codice dei contratti pubblici (d.lgs. 36/2023)',
    'art. 80 codice dei contratti pubblici del 2023',
    'art. 80 vecchio codice dei contratti pubblici (d.lgs. 36/2023)',
    'art. 80 codice dei contratti pubblici, come modificato dal d.lgs. 209/2024',
    'art. 226 codice dei contratti pubblici, d.lgs. 50/2016 abrogato',
    'art. 80 nuovo codice dei contratti pubblici (ex d.lgs. 50/2016)',
  ])('«%s» is the code in force', (query) => {
    expect(formerCode(query)).toBe(query);
    expect(readNormQuery(query)).toMatchObject({ ready: true, citation: { act_type: 'codice dei contratti pubblici' } });
  });

  it.each([
    'art. 80 codice dei contratti pubblici del 2019',
    'art. 80 vecchio codice dei contratti pubblici del 2023',
    'art. 80 vecchio codice dei contratti pubblici n. 99 del 2010',
    'art. 80 vecchio codice dei contratti pubblici, come modificato dal d.lgs. 56/2017',
  ])('«%s» is asked to the server', (query) => {
    const { ready, askServer, citation } = readNormQuery(query);
    expect(ready).toBe(false);
    expect(askServer).toMatch(/vecchio codice/);
    expect(citation?.act_type).toBeUndefined();
  });

  it.each(['art. 7 l. 241/1990 C.d.S. 393/1959', 'art. 50 codice appalti', 'codice appalti 163', 'art. 5 codice civile del 1942', ''])('«%s» is left as typed', (query) => {
    expect(formerCode(query)).toBe(query);
  });

  it('leaves a name the user gave', () => {
    const alias = { id: 'a', trigger: 'codice appalti', type: 'reference' as const, expandTo: 'd.lgs. 36/2023', searchParams: { act_type: 'decreto legislativo', act_number: '36', date: '2023' }, usageCount: 0, createdAt: '2026-12-28T00:00:00.000Z' };
    expect(readNormQuery('art. 80 codice appalti 2016', [alias]).citation).toMatchObject({ act_number: '36', date: '2023' });
  });

  it.each(['vecchio codice ', 'codice appalti ', 'art. 1 ', '50/2016 ', 'n. 50 del ', '18 aprile ', '2016 ', 'd.lgs. ', ' '])('the time does not grow with «%s»', (unit) => {
    const started = performance.now();
    formerCode(`${('d.lgs. 50/2016, art. 80 ' + unit.repeat(300)).slice(0, 499)}¦`);
    expect(performance.now() - started).toBeLessThan(100);
  });
});
