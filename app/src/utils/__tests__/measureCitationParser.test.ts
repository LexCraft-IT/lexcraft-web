import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseMeasureCitation } from '../measureCitationParser';

// The words and what they read as live in the convention's golden file (measure_citations), which
// the Python API's reader asserts too (tests/test_measure_citation.py): the two parsers cannot drift apart.
function findGolden(from: string): string {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'conventions', 'sources', 'golden.json');
    if (existsSync(candidate)) return candidate;
    if (dirname(dir) === dir) throw new Error('conventions/sources/golden.json not found above ' + from);
  }
}

interface Case { id: string; input: string; reference: { value: unknown; status: string } }
const { today, cases } = (JSON.parse(readFileSync(findGolden(__dirname), 'utf8')) as {
  measure_citations: { today: string; cases: Case[] };
}).measure_citations;
const ASSERTED = new Set(['decided', 'current', 'proposed']);

describe('parseMeasureCitation', () => {
  it('reads the cases of the golden file', () => expect(cases.length).toBeGreaterThan(30));

  for (const c of cases.filter((one) => ASSERTED.has(one.reference.status))) {
    it(`${c.id}: ${c.input}`, () => expect(parseMeasureCitation(c.input, today)).toEqual(c.reference.value));
  }

  it('returns quickly on a long hostile paste', () => {
    for (const hostile of ['Garante privacy, ' + 'n. 1 '.repeat(5000), 'Consob, delibera ' + '1/'.repeat(5000), 'doc. web ' + '9'.repeat(5000)]) {
      const start = performance.now();
      parseMeasureCitation(hostile, today);
      expect(performance.now() - start).toBeLessThan(500);
    }
  });

  it('reads nothing from words that are not a string', () => {
    expect(parseMeasureCitation(undefined as unknown as string, today)).toBeNull();
  });
});
