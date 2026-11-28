/**
 * How the results area is shared between the practice's table and the windows beside it
 * (spec §4.3; U2, the two views). Pure: the row measures the area and draws what this returns.
 */

/** The folded index's width: a rail with «Pratica» written along it. */
export const RAIL_WIDTH = 48;

/** The index's width in the reading view (U2 «Lettura»): the acts' headings and their articles, one a line. */
export const INDEX_WIDTH = 320;

/** The least width a window gets beside the index; below it the index folds into the rail. */
export const MIN_COLUMN_WIDTH = 420;

/**
 * The overview's grid (U2 «Panoramica»): one panel per act, tracks of at least 38.75rem a 1.5rem gap apart — one
 * column below about 1264 px of frame, two from there, three from about 1908 px; one act alone takes the width.
 */
export const OVERVIEW_GRID = 'grid grid-cols-[repeat(auto-fit,minmax(min(38.75rem,100%),1fr))] items-start gap-6';

export interface BesideLayout {
  /** The table's width (the whole area in the overview, the index beside windows), or `'rail'` when it is folded. */
  table: number | 'rail';
  /** One width per window, in the windows' order. */
  windows: number[];
}

/** `free` shared by `count` columns in whole pixels, the last taking the remainder. */
function share(free: number, count: number): number[] {
  const each = Math.floor(free / count);
  return Array.from({ length: count }, (_, i) => (i === count - 1 ? free - each * (count - 1) : each));
}

/**
 * Spike (scrivania), variant B: what a window asks when its text has a panel at its margin (a decision): the reader's
 * 61rem (42 of text, 1.5 of gap, 17.5 of panel) and what the window puts around it (16 px of gutter, 2 of border, 24 of
 * padding).
 */
export const PANEL_COLUMN_WIDTH = 976 + 42;

/**
 * No window: the table takes it all (the overview). Windows: the index takes `INDEX_WIDTH` and the windows share the
 * rest when each gets `MIN_COLUMN_WIDTH`; else the index folds into the rail and the windows share what it leaves.
 */
export function besideLayout(width: number, count: 0 | 1 | 2, panel = false): BesideLayout {
  const free = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  if (count === 0) return { table: free, windows: [] };
  // Spike (scrivania): the index gives way only where that, and nothing less, puts the panel beside the text.
  const foldForPanel = panel && count === 1 && free - INDEX_WIDTH < PANEL_COLUMN_WIDTH && free - RAIL_WIDTH >= PANEL_COLUMN_WIDTH;
  if (!foldForPanel && (free - INDEX_WIDTH) / count >= MIN_COLUMN_WIDTH) return { table: INDEX_WIDTH, windows: share(free - INDEX_WIDTH, count) };
  return { table: 'rail', windows: share(Math.max(0, free - RAIL_WIDTH), count) };
}

/**
 * «Lettura pulita» (ramo banco): no index; the windows share the whole width, each with its own row of commands.
 */
export function bancoWindowWidths(width: number, count: 0 | 1 | 2): number[] {
  const free = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  return count === 0 ? [] : share(free, count);
}
