import { describe, expect, it } from 'vitest';
import { parseLegalCitation } from './citationParser';
import { readNormQuery } from './normQuery';
import { twoCitations } from './secondCitation';

/** G-880: «vecchio codice appalti» is the code of 2006 or that of 2016, and the server offers both; never the code in force. */
describe('the old procurement code', () => {
  it.each(['vecchio codice appalti', 'vecchio codice degli appalti', 'vecchio codice contratti pubblici', 'vecchio codice dei contratti pubblici'].flatMap(
    (name) => [name, `art. 80 ${name}`, `art. 80 del ${name}`, `${name} art. 80`, `art. 80, comma 5, ${name}`, `Art. 80 ${name} (abrogato)`, `art. 80 ${name} 2016`, `art. 80 ${name} n. 50`]))(
    '«%s» is asked to the server, never opened here', (query) => {
      expect(readNormQuery(query)).toMatchObject({ ready: false, askServer: query });
      expect(readNormQuery(query).citation?.act_type).toBeUndefined();
    });

  it('keeps the act its own number and year name', () => {
    expect(readNormQuery('art. 80 vecchio codice degli appalti d.lgs. 50/2016')).toMatchObject({ ready: true, citation: { act_type: 'decreto legislativo', act_number: '50', date: '2016', article: '80' } });
    expect(readNormQuery('art. 80 del d.lgs. 50/2016 (vecchio codice dei contratti pubblici)')).toMatchObject({ ready: true, citation: { act_number: '50', date: '2016', article: '80' } });
  });

  it('leaves the code in force and the other old codes as they were', () => {
    expect(readNormQuery('art. 80 codice dei contratti pubblici')).toMatchObject({ ready: true, citation: { act_type: 'codice dei contratti pubblici', article: '80' } });
    expect(readNormQuery('art. 559 vecchio codice penale')).toMatchObject({ ready: true, citation: { act_type: 'codice penale', article: '559' } });
  });

  it('leaves a name the user gave', () => {
    const alias = { id: 'a', trigger: 'vecchio codice dei contratti pubblici', type: 'reference' as const, expandTo: 'codice dei contratti pubblici', searchParams: { act_type: 'codice dei contratti pubblici' }, usageCount: 0, createdAt: '2026-12-25T00:00:00.000Z' };
    expect(parseLegalCitation('art. 80 vecchio codice dei contratti pubblici', [alias])?.act_type).toBe('codice dei contratti pubblici');
  });

  it.each(['art. 80 vecchio codice degli appalti e art. 3 l. 241/1990', 'art. 5 l. 241/1990 e art. 80 vecchio codice appalti'])('«%s» is two citations', (query) => {
    expect(twoCitations(query)).toBe(true);
  });
});
