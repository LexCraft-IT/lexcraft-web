import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { readDecisionCitation, namesCourtOnly, namesEduCaseWithoutApplication, parseDecisionCitation } from '../decisionCitationParser';

// The words and what they read as live in the convention's golden file (decision_citations), which
// the Python API's /parse_decision asserts too (tests/test_decision_citation.py): the two parsers
// cannot drift apart.
function findGolden(from: string): string {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'conventions', 'sources', 'golden.json');
    if (existsSync(candidate)) return candidate;
    if (dirname(dir) === dir) throw new Error('conventions/sources/golden.json not found above ' + from);
  }
}

interface Expected { value: unknown; status: string }
interface CitationCase { input: string; reference: Expected; unsupported_court?: Expected }
const { today, cases } = (JSON.parse(readFileSync(findGolden(__dirname), 'utf8')) as {
  decision_citations: { today: string; cases: CitationCase[] };
}).decision_citations;
const NOW = new Date(`${today}T12:00:00Z`);
const ASSERTED = new Set(['decided', 'current', 'proposed']);
const asserted = cases.filter((c) => ASSERTED.has(c.reference.status));
const open = cases.filter((c) => !ASSERTED.has(c.reference.status));

describe('parseDecisionCitation', () => {
  it('reads the cases of the golden file', () => expect(asserted.length).toBeGreaterThan(30));

  for (const c of asserted) {
    // a court without a reader is the API's to name: the palette leaves those words to the norm parser
    it(c.input, () => expect(parseDecisionCitation(c.input, { now: NOW })).toEqual(c.reference.value));
  }

  // Waiting for the owner (the courts of the Union, design 2026-10-12 §8): listed, not asserted.
  it.skip.each(open.map((c) => [c.reference.status, c.input]))('%s: %s', () => {});

  it("leaves the input to the user's alias that starts it", () => {
    expect(parseDecisionCitation('cass 99999/2024', { aliasTriggers: ['cass'], now: NOW })).toBeNull();
  });

  it('compares alias triggers without dots, on both sides', () => {
    expect(parseDecisionCitation('cass 99999/2024', { aliasTriggers: ['cass.'], now: NOW })).toBeNull();
    expect(parseDecisionCitation('cass. 99999/2024', { aliasTriggers: ['cass'], now: NOW })).toBeNull();
  });

  it('returns quickly on a long hostile paste', () => {
    const hostile = 'Cass. ' + 'n. 1 '.repeat(5000);
    const start = performance.now();
    expect(parseDecisionCitation(hostile, { now: NOW })).toBeNull();
    expect(performance.now() - start).toBeLessThan(500);
  });
});

// The owners' walkthrough of 12 December 2026: a court's name alone was searched as a topic («la prende come tema»).
describe('namesCourtOnly', () => {
  it.each(['corte costituzionale', 'consiglio di stato', 'Cass. civ.', 'sent n. 42 corte cost.', 'TAR', 'corte di giustizia'])('%s: a court, a citation unfinished', (input) => {
    expect(namesCourtOnly(input)).toBe(true);
  });
  it.each(['ricorso al tar', 'liquidazione giudiziale', 'danno da cassazione della sentenza', 'cc 2043', 'consiglio di stato e appalti'])('%s: not', (input) => {
    expect(namesCourtOnly(input)).toBe(false);
  });
});

// The usual citation of a judgment of the Strasbourg Court names its parties, not its application. The core finds a
// judgment by the application only (`hudoc.find_query`), so the palette asks for it instead of searching a topic.
describe('namesEduCaseWithoutApplication', () => {
  it.each([
    'CEDU Contrada c. Italia',
    'CEDU, Contrada c. Italia (n. 3), 14 aprile 2015',
    'Corte EDU, 14 aprile 2015, Contrada c. Italia (n. 3)',
    'Corte europea dei diritti dell’uomo, Scoppola c. Italia (n. 2)',
    'Contrada c. Italia (n. 3)',
    'cedu torreggiani e altri c. italia',
  ])('%s: a case with no application', (input) => {
    expect(namesEduCaseWithoutApplication(input)).toBe(true);
    // never read as a decision by the citation parser: the words are asked about, not opened
    expect(parseDecisionCitation(input)).toBeNull();
  });

  it.each([
    'CEDU, art. 8',
    'CEDU',
    'Corte EDU, 8 gennaio 2013, Torreggiani e altri c. Italia, ric. n. 43517/09',
    'CEDU Contrada c. Italia, ric. n. 66655/13',
    'Trib. Milano, Rossi c. Bianchi',
    'Rossi c. Bianchi',
    'danno da cassazione della sentenza',
    'art. 6 GDPR',
  ])('%s: not', (input) => {
    expect(namesEduCaseWithoutApplication(input)).toBe(false);
  });
});

// Only an explicit head of the Strasbourg Court makes the Union's cases «Commissione c. Italia» or «CGUE …» its own.
describe('namesEduCaseWithoutApplication — the Union is not Strasbourg', () => {
  it.each([
    'Commissione c. Italia',
    'Commissione europea c. Italia',
    'CGUE Rossi c. Italia',
    'CGCE, Rossi c. Italia',
    'Trib. UE, Rossi c. Italia',
    'Corte giust. Rossi c. Italia',
  ])('%s: not', (input) => {
    expect(namesEduCaseWithoutApplication(input)).toBe(false);
  });

  it('keeps the explicit head of the Court', () => {
    expect(namesEduCaseWithoutApplication('CEDU Commissione c. Italia')).toBe(true);
    expect(namesEduCaseWithoutApplication('Corte EDU, Contrada c. Italia')).toBe(true);
  });
});

describe('the Corte costituzionale numbers by the year of deposit (T202)', () => {
  const now = new Date('2026-12-17');
  it.each([
    ['Corte costituzionale con sentenza 4 dicembre 2013 - 13 gennaio 2014, n. 1', 1, 2014],
    ['Corte Costituzionale con ordinanza 28 dicembre 2001 - 10 gennaio 2002, n. 3', 3, 2002],
    ['Corte Costituzionale con sentenza 20-23 giugno 1994, n. 253', 253, 1994],
    ['Corte costituzionale, sentenza n. 1 del 13 gennaio 2014', 1, 2014],
    ['Corte cost. n. 253/1994', 253, 1994],
  ])('%s', (text, numero, anno) => {
    const read = readDecisionCitation(text, { now });
    expect(read?.reference).toMatchObject({ corte: 'corte_costituzionale', numero, anno });
  });

  it('the Cassazione keeps its own rule', () => {
    const read = readDecisionCitation('Cass. civ., sez. III, 4 dicembre 2013 - 13 gennaio 2014, n. 1', { now });
    expect(read?.reference.anno).toBe(2013);
  });
});
