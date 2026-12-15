import { describe, expect, it } from 'vitest';
import { SEARCH_CLOSE, SEARCH_OPEN, springEasing } from './motion';

const points = (easing: string) => easing.replace(/^linear\(|\)$/g, '').split(', ').map(Number);

describe('springEasing', () => {
  it('starts at 0, ends at 1 and overshoots by under 1 %', () => {
    const p = points(springEasing({ duration: 0.32, bounce: 0.15 }, 0.4));
    expect(p[0]).toBe(0);
    expect(p.at(-1)).toBe(1);
    expect(Math.max(...p)).toBeGreaterThan(1);
    expect(Math.max(...p)).toBeLessThan(1.01);
  });
  it('is the Dynamic Island\'s ⌘K spring (Luca 3-12): 400 ms open with a hint of bounce, 190 ms close', () => {
    expect(SEARCH_OPEN.duration).toBe(400);
    expect(points(SEARCH_OPEN.easing)).toHaveLength(25);
    expect(SEARCH_CLOSE.duration).toBe(190);
  });
});
