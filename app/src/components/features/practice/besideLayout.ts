/**
 * How the results area is shared between the practice's index and the row of windows beside it (spec §4.3). Pure: the
 * row measures the area and draws what this returns.
 *
 * The reading view has three columns, side by side and never over one another: the rail (the button that closes and
 * opens the index), the index, and the row of windows. The windows keep a readable width each; when they do not all fit
 * the row scrolls sideways, with a snap on the edge of each window.
 */

/** The rail: the index's button, a column of its own so that opening the index never covers a window. */
export const RAIL_WIDTH = 48;

/** The index's width in the reading view (U2 «Lettura»): the acts' headings and their articles, one a line. */
export const INDEX_WIDTH = 320;

/**
 * The least a window is allowed: about 65 characters a line at the reading size (the text's 17 px serif is about 8 px a
 * character, and a window has 24 px of padding and 2 of border), with the tabs of its panel on one row.
 */
export const MIN_WINDOW_WIDTH = 560;

/** The gap between two windows. */
export const WINDOW_GAP = 16;

/**
 * The overview's grid (U2 «Panoramica»): one panel per act, tracks of at least 38.75rem a 1.5rem gap apart — one
 * column below about 1264 px of frame, two from there, three from about 1908 px; one act alone takes the width.
 */
export const OVERVIEW_GRID = 'grid grid-cols-[repeat(auto-fit,minmax(min(38.75rem,100%),1fr))] items-start gap-6';

/** What is left of `width` for the windows, after the rail and the index when they are drawn. */
export function stripWidth(width: number, indexOpen: boolean, withIndex = true): number {
  const free = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  if (!withIndex) return free;
  return Math.max(0, free - RAIL_WIDTH - (indexOpen ? INDEX_WIDTH : 0));
}

export interface WindowSizes {
  /** The width of each window, all alike. */
  width: number;
  /** True when the windows together are wider than the strip: it scrolls sideways. */
  scrolls: boolean;
}

/**
 * `count` windows in a strip `strip` wide: they share it while each keeps `MIN_WINDOW_WIDTH`; narrower, each keeps the
 * least and the strip scrolls. A single window takes the whole strip, whatever it is (a narrow screen gives it what it
 * has), and the least is never wider than the strip: the first window is never half out of sight.
 */
export function windowSizes(strip: number, count: number): WindowSizes {
  const room = Number.isFinite(strip) ? Math.max(0, Math.floor(strip)) : 0;
  if (count <= 0) return { width: room, scrolls: false };
  const share = Math.floor((room - (count - 1) * WINDOW_GAP) / count);
  const least = Math.min(MIN_WINDOW_WIDTH, room);
  const width = Math.max(least, share);
  return { width, scrolls: count * width + (count - 1) * WINDOW_GAP > room };
}

/** The shared panel's share of the row, as the single reading's (33 % of the sheet, never under 19rem). */
export const PANEL_SHARE = 0.33;
export const PANEL_MIN_WIDTH = 304;

/** «Lettura pulita» (ramo banco): the panel's width, 0 when the windows would be left with less than a window. */
export function bancoPanelWidth(width: number, withPanel: boolean): number {
  const free = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  if (!withPanel) return 0;
  const panel = Math.max(PANEL_MIN_WIDTH, Math.round(free * PANEL_SHARE));
  return free - panel >= MIN_WINDOW_WIDTH ? panel : 0;
}
