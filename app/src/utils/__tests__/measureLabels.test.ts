import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { citeMeasure, measureKey, measurePath, referencePath, shortMeasure } from '../measureLabels';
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
});
