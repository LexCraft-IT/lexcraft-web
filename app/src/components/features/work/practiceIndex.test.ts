import { describe, expect, it } from 'vitest';
import * as fx from './__fixtures__';
import { nextByPractice } from './practiceIndex';

describe('nextByPractice — a practice\'s next event on the list of dossiers', () => {
  it('is the earliest open event not past', () => {
    expect(nextByPractice([fx.eventCheck, fx.eventHearing, fx.eventOverdue]).next.get('P-001')?.code).toBe('E-0005');
  });

  it('is an open event with no date («Senza data») when nothing dated is to come, and the alarm is raised', () => {
    const only = nextByPractice([fx.eventNoDate]);
    expect(only.next.get('P-001')?.code).toBe('E-0008');
    expect(only.alarms.has('P-001')).toBe(true);
    // A past one is no «next» either: the event with no date is what the practice waits for.
    expect(nextByPractice([fx.eventOverdue, fx.eventNoDate]).next.get('P-001')?.code).toBe('E-0008');
  });

  it('never takes it over a dated event to come, in whatever order they come', () => {
    expect(nextByPractice([fx.eventNoDate, fx.eventHearing]).next.get('P-001')?.code).toBe('E-0001');
    expect(nextByPractice([fx.eventHearing, fx.eventNoDate]).next.get('P-001')?.code).toBe('E-0001');
  });

  it('is not one that is closed', () => {
    const closed = { ...fx.eventNoDate, open: false, status: 'not_due' as const, alarm: null };
    expect(nextByPractice([closed]).next.size).toBe(0);
  });
});
