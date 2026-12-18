import { describe, expect, it } from 'vitest';
import type { Dossier } from '../../../types';
import { sortByDue } from './dossierSort';

const dossier = (id: string, title: string): Dossier => ({ id, title, createdAt: '2027-01-01T09:00:00.000Z', kind: 'lavoro', items: [] });
const titles = (list: Dossier[]) => list.map((d) => d.title);

describe('sortByDue — the list by deadline', () => {
  // Day each one waits for (null: nothing dated), who is to be pointed out, who is closed.
  const days: Record<string, string | null> = { late: '2027-03-01', soon: '2027-03-12', far: '2027-06-01', undatedWithDay: '2027-09-01', undatedOnly: null, none: null, closed: null };
  const alerts = new Set(['late', 'undatedWithDay', 'undatedOnly']);
  const list = ['closed', 'none', 'far', 'undatedOnly', 'soon', 'undatedWithDay', 'late'].map((id) => dossier(id, id));
  const sort = (alertOf?: (d: Dossier) => boolean) => sortByDue(list, (d) => days[d.id], (d) => d.id === 'closed', alertOf);

  it('puts the alerts first, then the dated by day, then who waits for nothing, the closed last', () => {
    expect(titles(sort((d) => alerts.has(d.id)))).toEqual(['late', 'undatedWithDay', 'undatedOnly', 'soon', 'far', 'none', 'closed']);
  });

  it('an event with no date outranks a nearer term, and one with no day at all goes after the alerts that have one', () => {
    const order = titles(sort((d) => alerts.has(d.id)));
    expect(order.indexOf('undatedWithDay')).toBeLessThan(order.indexOf('soon'));
    expect(order.indexOf('undatedOnly')).toBeGreaterThan(order.indexOf('undatedWithDay'));
    expect(order.indexOf('undatedOnly')).toBeLessThan(order.indexOf('soon'));
  });

  it('without alerts it is the order it always was: by day, then by name, the closed last', () => {
    expect(titles(sort())).toEqual(['late', 'soon', 'far', 'undatedWithDay', 'none', 'undatedOnly', 'closed']);
  });
});
