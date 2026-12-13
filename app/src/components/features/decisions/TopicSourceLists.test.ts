import { describe, expect, it } from 'vitest';
import { measureDays } from './TopicSourceLists';

describe('measureDays', () => {
  const today = '2026-12-13';

  it('never asks a day after today: the current year ends today', () => {
    expect(measureDays('garante_privacy', 2026, 2026, today)).toEqual({ dal: '2026-01-01', al: today, outside: false });
  });

  it('never asks a day before the authority began: the range starts where its list does', () => {
    expect(measureDays('garante_privacy', 1990, 2000, today)).toEqual({ dal: undefined, al: '2000-12-31', outside: false });
    expect(measureDays('consob', 1960, undefined, today)).toEqual({ dal: undefined, al: undefined, outside: false });
  });

  it('a range wholly before the authority began asks nothing', () => {
    expect(measureDays('garante_privacy', 1980, 1990, today).outside).toBe(true);
    expect(measureDays('consob', 1980, 1990, today).outside).toBe(false);
  });

  it('no years, no days', () => {
    expect(measureDays('consob', undefined, undefined, today)).toEqual({ dal: undefined, al: undefined, outside: false });
  });
});
