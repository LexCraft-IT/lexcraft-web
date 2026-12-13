import { describe, expect, it } from 'vitest';
import { byDateOpenFirst } from './workEventOrder';
import * as fx from './__fixtures__';

const ev = (code: string, effectiveDate: string | null, open = true, time: string | null = null) => ({ ...fx.eventHearing, code, effectiveDate, open, time });
const codes = (events: ReturnType<typeof byDateOpenFirst>) => events.map((event) => event.code);

describe('the proceeding\'s events by date (W12)', () => {
  it('open ones by date, undated after them, then the closed and postponed, latest first', () => {
    expect(codes(byDateOpenFirst([
      ev('E-0001', '2027-02-15', false), ev('E-0002', '2027-03-11'), ev('E-0003', '2027-04-20'), ev('E-0004', null), ev('E-0005', '2027-01-05'), ev('E-0006', '2026-12-01', false), ev('E-0007', null, false),
    ]))).toEqual(['E-0005', 'E-0002', 'E-0003', 'E-0004', 'E-0001', 'E-0006', 'E-0007']);
  });

  it('on one day by the hour, then by code', () => {
    expect(codes(byDateOpenFirst([
      ev('E-0001', '2027-03-18', true, '15:00'), ev('E-0002', '2027-03-18', true, '09:00'), ev('E-0003', '2027-03-18'), ev('E-0004', '2027-03-18', true, '09:00'),
    ]))).toEqual(['E-0003', 'E-0002', 'E-0004', 'E-0001']);
  });
});
