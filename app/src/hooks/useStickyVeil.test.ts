import { describe, expect, it } from 'vitest';
import { isStuck } from './useStickyVeil';


describe('isStuck', () => {
  it('is bare at rest and veiled once the row is pinned with content under it', () => {
    const scroller = document.createElement('div');
    Object.defineProperty(scroller, 'scrollTop', { value: 0, configurable: true });
    document.body.append(scroller);
    const el = document.createElement('div');
    el.style.cssText = 'position: sticky; top: 0px';
    el.getBoundingClientRect = () => ({ top: 120 }) as DOMRect;
    scroller.getBoundingClientRect = () => ({ top: 0, bottom: 800 }) as DOMRect;
    scroller.append(el);
    expect(isStuck(el, scroller)).toBe(false);
    Object.defineProperty(scroller, 'scrollTop', { value: 300, configurable: true });
    el.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
    expect(isStuck(el, scroller)).toBe(true);
  });
});
