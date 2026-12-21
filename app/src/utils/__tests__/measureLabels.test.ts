import { saysDay, measureFront } from '../measureDisplay';
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { citeMeasure, measureKey, measurePath, parseMeasurePath, referencePath, shortMeasure } from '../measureLabels';
import type { MeasureIdentity, MeasureReference } from '../../types/measures';

// The identities, keys, pages and labels live in the convention's golden file (`measures`), which the
// server (`norms/measures.ts`) and the Python API assert too: the three cannot drift apart.
function findGolden(from: string): string {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'conventions', 'sources', 'golden.json');
    if (existsSync(candidate)) return candidate;
    if (dirname(dir) === dir) throw new Error('conventions/sources/golden.json not found above ' + from);
  }
}

interface Expected { value: unknown; status: string }
interface MeasureCase {
  id: string;
  input: { reference: MeasureReference & { data: string }; attributes: { docweb?: number } };
  identity: { key: Expected; path: Expected; reference_path: Expected };
  labels: { citation: Expected; short: Expected };
}
const { measures } = JSON.parse(readFileSync(findGolden(__dirname), 'utf8')) as { measures: MeasureCase[] };

/** The golden reference as `parseMeasurePath` reads it: the genre of a CONSOB document is no part of its address. */
function withoutGenre(reference: MeasureReference & { genere?: string }): MeasureReference {
  const named: MeasureReference & { genere?: string } = { ...reference };
  delete named.genere;
  // a document with no number is named by what opens it alone, the day is its attribute
  if (!named.numero) delete named.data;
  return named;
}

describe('the measures of the golden file', () => {
  it('has the cases', () => expect(measures.length).toBeGreaterThanOrEqual(10));

  for (const c of measures) {
    const named = { ...c.input.reference, docweb: c.input.attributes.docweb ?? c.input.reference.docweb } as MeasureIdentity;
    it(`${c.id}: key, page, citation and short form`, () => {
      expect(measureKey(named)).toBe(c.identity.key.value);
      expect(measurePath(named)).toBe(c.identity.path.value);
      expect(citeMeasure(named)).toBe(c.labels.citation.value);
      expect(shortMeasure(named)).toBe(c.labels.short.value);
    });

    it(`${c.id}: the page of its reference without the day`, () => {
      const ref = { ...c.input.reference, data: undefined, anno: Number(c.input.reference.data.slice(0, 4)) } as MeasureReference;
      // the golden file's reference page has the year (a Garante number) or no date at all (CONSOB)
      expect(referencePath(ref)).toBe(c.identity.reference_path.value);
    });
  }

  for (const c of measures) {
    const { reference } = c.input;
    // the identity's page names the day, or what opens a document with no number
    it(`${c.id}: the page reads back into its reference`, () => {
      const expected = withoutGenre(reference);
      expect(parseMeasurePath(c.identity.path.value as string)).toEqual(expected);
    });

    it(`${c.id}: the page of its reference reads back with the year, or no day`, () => {
      const named = withoutGenre(reference);
      // a Garante number's reference page has the year; a CONSOB one has no day at all; a document with no number is the same page
      const expected = named.numero && named.autorita === 'garante_privacy'
        ? { ...named, data: undefined, anno: Number(reference.data.slice(0, 4)) }
        : named.numero ? { ...named, data: undefined } : named;
      expect(parseMeasurePath(c.identity.reference_path.value as string)).toEqual(expected);
    });
  }
});

describe('parseMeasurePath refuses what is not a measure\'s address', () => {
  it.each([
    '/provvedimenti',
    '/provvedimenti/garante-privacy',
    '/provvedimenti/garante-privacy/2023-03-30',
    '/provvedimenti/garante-privacy/2023-03-30/0112',
    '/provvedimenti/garante-privacy/2023-03-30/112/x',
    '/provvedimenti/garante-privacy/doc-web/abc',
    '/provvedimenti/garante-privacy/doc-web/0',
    '/provvedimenti/garante-privacy/23/112',
    '/provvedimenti/agcom/2023/1',
    '/provvedimenti/consob/decreto/23623',
    '/provvedimenti/consob/delibera/13_25',
    '/provvedimenti/consob/delibera/2025-7-2/23623',
    '/provvedimenti/consob/comunicazione/13_25_26_27_28_29',
    '/provvedimenti/consob/comunicazione/DEM_1/extra/more',
    '/provvedimenti/consob/pagina',
    '/provvedimenti/consob/pagina/..',
    '/provvedimenti/consob/pagina/Avviso',
    '/provvedimenti/consob/pagina/https:/evil.example',
    '/sentenze/cassazione/1/2024',
  ])('%s', (path) => expect(parseMeasurePath(path)).toBeNull());

  it('reads a communication number written with a slash and a trailing slash in the address', () => {
    expect(parseMeasurePath('/provvedimenti/consob/comunicazione/DEM_6064293/')).toEqual({ autorita: 'consob', tipo: 'comunicazione', numero: 'DEM/6064293' });
  });
  it('refuses a Bollettino page the API would refuse: a segment of dots, more than 200 characters', () => {
    expect(parseMeasurePath('/provvedimenti/consob/pagina/avviso/..')).toBeNull();
    expect(parseMeasurePath('/provvedimenti/consob/pagina/' + 'a'.repeat(120) + '/' + 'b'.repeat(90))).toBeNull();
    expect(parseMeasurePath('/provvedimenti/consob/pagina/avviso-consob-del-9-maggio-2025-1')).toEqual({ autorita: 'consob', pagina: 'avviso-consob-del-9-maggio-2025-1' });
  });
});

describe('saysDay', () => {
  it('reads a day in a title, the first of a month with its «°» too, never as the tail of another day', () => {
    expect(saysDay('Provvedimento del 30 marzo 2023', '2023-03-30')).toBe(true);
    expect(saysDay('Provvedimento del 1° marzo 2023', '2023-03-01')).toBe(true);
    expect(saysDay('Provvedimento del 11 marzo 2023', '2023-03-01')).toBe(false);
    expect(saysDay('Blocco del trattamento', '2023-03-30')).toBe(false);
    expect(saysDay(undefined, '2023-03-30')).toBe(false);
  });
});

describe('measureFront (R6)', () => {
  it('names a measure by its kind and number, the authority over it, its day and web document under it', () => {
    const garante = { esito: 'trovata', autorita: 'garante_privacy', identita: { autorita: 'garante_privacy', numero: '112', data: '2023-03-30', docweb: 9870832 },
      attributi: { data: '2023-03-30' }, testo: { testo: '' }, fonte: { nome: 'Garante' } } as const;
    expect(measureFront(garante as never)).toEqual({ over: 'Garante privacy', title: 'Provvedimento n. 112', after: ['del 30 marzo 2023', 'doc. web n. 9870832'] });
    const consob = { esito: 'trovata', autorita: 'consob', identita: { autorita: 'consob', tipo: 'richiamo_attenzione', numero: '1/24', data: '2024-03-01' },
      attributi: {}, testo: { testo: '' }, fonte: { nome: 'Consob' } } as const;
    expect(measureFront(consob as never).title).toBe('Richiamo di attenzione n. 1/24');
    const bare = { esito: 'trovata', autorita: 'garante_privacy', identita: null, attributi: { titolo: 'Newsletter del 3 marzo 2023', data: '2023-03-03' }, testo: { testo: '' }, fonte: { nome: 'Garante' } } as const;
    expect(measureFront(bare as never)).toEqual({ over: 'Garante privacy', title: 'Newsletter del 3 marzo 2023', after: [] });
  });
});
