import { cn } from '../../../../lib/utils';

/**
 * How a document being written looks (rifinitura 2, R11): the window that holds it, the table the sheet lies on, and the
 * sheet. The sheet is the document: its white, its black and its font are the document's own and the same in both
 * themes — the only values of the app that are not Pietra's. Everything around the sheet is Pietra's.
 *
 * Two editors use it: the templates' (`modelli/editor/TemplateEditor`, which writes the text on the sheet) and the
 * documents' (`documenti/editor`, whose engine draws its own page: it takes the table and `SHEET_ENGINE`).
 */

/**
 * The window: the bar on top, the table under it. A column, so the table scrolls and the bar stays. Nothing clips it: the
 * bar's «⋯» menu opens over the table and beyond the window on a phone; the table rounds its own lower corners.
 */
export const EDITOR_WINDOW = 'flex min-h-0 flex-col rounded-md border border-ink-300 bg-card shadow-md dark:border-ink-700';

/** The table the sheet lies on: the page's ground, a tone darker, so the sheet stands out in both themes. It scrolls. */
export const EDITOR_TABLE = cn(
  'min-h-0 min-w-0 flex-1 overflow-y-auto rounded-b-md px-2 pb-6 pt-2.5 md:px-6 md:pb-10 md:pt-[22px]',
  'bg-[color-mix(in_oklab,hsl(var(--background))_70%,var(--color-ink-200))] dark:bg-[color-mix(in_oklab,hsl(var(--background))_80%,black)]',
);

/** The paper: white in the dark too, with the document's black. */
export const SHEET_PAPER = 'rounded-[2px] bg-white text-stone-900 shadow-md';

/** The document's letters: the font an act is filed in, at the size it is read on the sheet. */
export const SHEET_TEXT = "font-[family-name:'Times_New_Roman',Times,'Liberation_Serif',serif] text-base/[1.5]";

/** A sheet the text is written on: as wide as a page reads, with a page's margins (narrow on a phone). */
export const SHEET = cn('mx-auto w-full max-w-[46rem] px-[22px] pb-10 pt-7 outline-none md:px-[72px] md:pb-20 md:pt-16', SHEET_PAPER, SHEET_TEXT);

/** The place of an engine that draws its own page (a canvas): on the table, at full width, with no paper of ours. */
export const SHEET_ENGINE = 'mx-auto w-full min-w-0';
