import { describe, expect, it } from 'vitest';
import { INDEX_WIDTH, MIN_WINDOW_WIDTH, PANEL_MIN_WIDTH, RAIL_WIDTH, WIDE_WINDOW_WIDTH, WINDOW_GAP, bancoPanelWidth, stripWidth, windowSizes } from './besideLayout';

describe('stripWidth', () => {
  it('leaves the windows what the rail and the open index leave', () => {
    expect(stripWidth(1200, true)).toBe(1200 - RAIL_WIDTH - INDEX_WIDTH);
  });
  it('leaves them the rail\'s gap less when the index is closed, and all of it with no index', () => {
    expect(stripWidth(1200, false)).toBe(1200 - RAIL_WIDTH);
    expect(stripWidth(1200, true, false)).toBe(1200);
  });
  it('never goes below zero, and reads a width that is not finite as none', () => {
    expect(stripWidth(100, true)).toBe(0);
    expect(stripWidth(Number.NaN, true)).toBe(0);
  });
});

describe('windowSizes', () => {
  it('gives one window the whole strip', () => {
    expect(windowSizes(900, 1)).toEqual({ width: 900, scrolls: false });
  });
  it('shares the strip while every window keeps its least', () => {
    const { width, scrolls } = windowSizes(1300, 2);
    expect(width).toBe(Math.floor((1300 - WINDOW_GAP) / 2));
    expect(width).toBeGreaterThanOrEqual(MIN_WINDOW_WIDTH);
    expect(scrolls).toBe(false);
  });
  it('keeps the least and scrolls when they do not all fit: three, four, six', () => {
    for (const count of [3, 4, 6]) {
      const sizes = windowSizes(1100, count);
      expect(sizes.width).toBe(MIN_WINDOW_WIDTH);
      expect(sizes.scrolls).toBe(true);
    }
  });
  it('never makes the least wider than the strip: a narrow window still shows its first one whole', () => {
    expect(windowSizes(400, 3).width).toBe(400);
  });
  it('is exact where they just fit', () => {
    const strip = 2 * MIN_WINDOW_WIDTH + WINDOW_GAP;
    expect(windowSizes(strip, 2)).toEqual({ width: MIN_WINDOW_WIDTH, scrolls: false });
  });
});

describe('bancoPanelWidth', () => {
  it('draws no panel with no article window', () => {
    expect(bancoPanelWidth(1500, false)).toBe(0);
  });
  it('takes a third, never under its least, while a window keeps its least', () => {
    expect(bancoPanelWidth(1150, true)).toBe(Math.round(1150 * 0.33));
    expect(bancoPanelWidth(1000, true)).toBe(330);
    expect(bancoPanelWidth(900, true)).toBe(Math.max(PANEL_MIN_WIDTH, Math.round(900 * 0.33)));
  });
  it('takes the room left once every window has its text at the wide measure (G-841)', () => {
    expect(bancoPanelWidth(1600, true)).toBe(1600 - WIDE_WINDOW_WIDTH);
    // two windows: a third is still more than what they leave on the widest row (2400 px)
    expect(bancoPanelWidth(2400, true, 2)).toBe(Math.round(2400 * 0.33));
  });
  it('keeps its third where the text is as wide as its window («Larghezza del testo: Piena»)', () => {
    expect(bancoPanelWidth(1600, true, 1, true)).toBe(528);
    expect(bancoPanelWidth(1150, true, 1, true)).toBe(bancoPanelWidth(1150, true));
  });
  it('is not drawn where the windows would be left with less than their least', () => {
    expect(bancoPanelWidth(800, true)).toBe(0);
  });
  it('counts every window: two beside it on a laptop leave the panel out rather than scroll the row', () => {
    // a 1512 px screen: the row is 1200 px; a third would leave 804, short of two windows of 560
    expect(bancoPanelWidth(1200, true, 2)).toBe(0);
    expect(bancoPanelWidth(1200, true, 1)).toBe(396);
    // wide enough for both and the panel
    const wide = 2 * MIN_WINDOW_WIDTH + WINDOW_GAP + 600;
    expect(bancoPanelWidth(wide, true, 2)).toBe(Math.max(PANEL_MIN_WIDTH, Math.round(wide * 0.33)));
  });
  it('stays when leaving it out would not make the windows fit: the strip scrolls either way', () => {
    // four windows need 2288 px: on a 2000 px row they scroll with or without the panel
    expect(bancoPanelWidth(2000, true, 4)).toBe(Math.round(2000 * 0.33));
  });
});
