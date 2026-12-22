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

/**
 * A window whose text has its wide measure (`--container-reading-wide`, 46rem = 736 px): beside it the window's 2 px of
 * border, the scroller's rail (24), the body's inset (`--banco-inset`, 32 a side) and the page's own (`banco.css`,
 * `[data-reading-page]`: 60 in all); the text root's 16 px a side are given back by a negative margin. Measured in the
 * browser. Wider, a window only adds white beside its text.
 */
export const WIDE_WINDOW_WIDTH = 736 + 2 + 24 + 64 + 60;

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

/** The shared panel's least share of the row (33 % of it, never under 19rem). */
export const PANEL_SHARE = 0.33;
export const PANEL_MIN_WIDTH = 304;

/**
 * «Lettura pulita» (ramo banco): the panel's width, 0 when the `count` windows beside it would not all keep their least
 * with it and would without it. When they would not fit either way (three windows and more on most screens) the strip
 * scrolls whatever is done, and the panel stays while one whole window is still in sight beside it.
 * Counting one window only (as before 12 December) left a topic window and an article on a laptop (a 1200 px row: a
 * 396 px panel, 804 for two windows of 560) in a strip that scrolled sideways, the first window cut at the left edge
 * (the owners' walkthrough, 12/12). Without the panel the windows share the row and an article draws its sections under
 * its text, as a narrow reading does.
 * Once every window's text has its wide measure (`WIDE_WINDOW_WIDTH`) the panel takes the room left, as «A margine» does
 * beside a single reading (G-841): fixed at a third, a lone window on a wide screen kept the white beside its text.
 * Only with «Contenuta»: a text as wide as its window (`fullText`) leaves no white, and the panel keeps its share.
 */
export function bancoPanelWidth(width: number, withPanel: boolean, count = 1, fullText = false): number {
  const free = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  if (!withPanel) return 0;
  const windows = Math.max(1, count);
  const left = fullText ? 0 : free - windows * WIDE_WINDOW_WIDTH - (windows - 1) * WINDOW_GAP;
  const panel = Math.max(PANEL_MIN_WIDTH, Math.round(free * PANEL_SHARE), left);
  const need = windows * MIN_WINDOW_WIDTH + (windows - 1) * WINDOW_GAP;
  if (free - panel >= need) return panel;
  if (free >= need) return 0;
  // Scrolling either way: the panel stays while a whole window is still in sight beside it.
  return free - panel >= MIN_WINDOW_WIDTH ? panel : 0;
}
