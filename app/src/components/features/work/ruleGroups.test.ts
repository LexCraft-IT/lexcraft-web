import { describe, expect, it } from 'vitest';
import { ruleGroups, ruleLabel } from './ruleGroups';
import * as fx from './__fixtures__';
import type { WorkRule } from '../../../types/work';

const rule = (code: string, description: string, direction: WorkRule['direction'], origin: string, reference: string | null = null): WorkRule =>
  ({ ...fx.ruleValidated, code, description, direction, origin, reference });

const all = [
  rule('IMPUGN-BREVE-30', 'Appello: 30 giorni dalla notifica della sentenza', 'forward', 'lexcraft', 'art. 325 c.p.c.'),
  rule('MEM-171TER-1', 'Memoria integrativa n. 1: 40 giorni prima dell’udienza', 'backward', 'lexcraft', 'art. 171-ter n. 1 c.p.c.'),
  rule('COST-CONV-70', 'Costituzione del convenuto: 70 giorni prima dell’udienza', 'backward', 'lexcraft', 'art. 166 c.p.c.'),
  rule('BOZZA-ATTI-10', 'Bozza dell’atto all’avvocato che rivede', 'backward', 'example', 'regola interna dello studio'),
];
const shape = (groups: ReturnType<typeof ruleGroups>) => groups.map((g) => [g.label, g.rules.map((r) => r.code)]);

describe('ruleGroups (W4)', () => {
  it('from a hearing: the terms before it first, then after, the firm\'s own rules apart', () => {
    expect(shape(ruleGroups(all, 'hearing'))).toEqual([
      ["Prima dell'evento di partenza", ['COST-CONV-70', 'MEM-171TER-1']],
      ["Dopo l'evento di partenza", ['IMPUGN-BREVE-30']],
      ['Regole dello studio', ['BOZZA-ATTI-10']],
    ]);
  });

  it('from another event, or none chosen yet: the terms after it first; an empty group is left out', () => {
    expect(shape(ruleGroups(all.slice(0, 1), 'deadline'))).toEqual([["Dopo l'evento di partenza", ['IMPUGN-BREVE-30']]]);
    expect(shape(ruleGroups(all, null))[0][0]).toBe("Dopo l'evento di partenza");
  });

  it('a rule reads by what it is and its source, never by its code', () => {
    expect(ruleLabel(all[1])).toBe('Memoria integrativa n. 1: 40 giorni prima dell’udienza — art. 171-ter n. 1 c.p.c.');
    expect(ruleLabel({ ...all[1], validated: false, reference: null })).toBe('Memoria integrativa n. 1: 40 giorni prima dell’udienza (non convalidata)');
  });

  it('two rules that read the same are told apart by their code', () => {
    const twin = { ...all[0], code: 'IMPUGN-BREVE-30-BIS' };
    expect(ruleLabel(all[0], [...all, twin])).toBe('Appello: 30 giorni dalla notifica della sentenza — art. 325 c.p.c. (IMPUGN-BREVE-30)');
    expect(ruleLabel(all[1], [...all, twin])).toBe('Memoria integrativa n. 1: 40 giorni prima dell’udienza — art. 171-ter n. 1 c.p.c.');
  });
});
