import { describe, expect, it } from 'vitest';
import { clockWords, countWords, durationFrom, EXAM_SECONDS, formatClock, remainingSeconds, thresholdPassed } from './simulationClock';

describe('the simulation clock', () => {
  it('gives seven hours, and a shorter time only when the address asks for a valid one', () => {
    expect(EXAM_SECONDS).toBe(25200);
    expect(durationFrom('')).toBe(25200);
    expect(durationFrom('?secondi=60')).toBe(60);
    expect(durationFrom('?secondi=5')).toBe(25200);
    expect(durationFrom('?secondi=99999')).toBe(25200);
    expect(durationFrom('?secondi=abc')).toBe(25200);
  });
  it('counts the seconds left, never under zero', () => {
    expect(remainingSeconds(1000, 60, 1000)).toBe(60);
    expect(remainingSeconds(1000, 60, 1500)).toBe(60);
    expect(remainingSeconds(1000, 60, 60_000)).toBe(1);
    expect(remainingSeconds(1000, 60, 61_000)).toBe(0);
    expect(remainingSeconds(1000, 60, 999_000)).toBe(0);
  });
  it('writes the time as a clock and in words', () => {
    expect(formatClock(25200)).toBe('7:00:00');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatClock(-3)).toBe('0:00:00');
    expect(clockWords(25200)).toBe('7 ore');
    expect(clockWords(3660)).toBe('1 ora e 1 minuto');
    expect(clockWords(900)).toBe('15 minuti');
    expect(clockWords(1)).toBe('1 secondo');
    expect(clockWords(45)).toBe('45 secondi');
  });
  it('says a threshold once, as it is passed', () => {
    expect(thresholdPassed(3601, 3600)).toBe(3600);
    expect(thresholdPassed(3600, 3599)).toBeNull();
    expect(thresholdPassed(901, 899)).toBe(900);
    expect(thresholdPassed(5000, 4999)).toBeNull();
  });
  it('counts the words of an essay', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   ')).toBe(0);
    expect(countWords('In  fatto\ne in diritto')).toBe(5);
  });
});
