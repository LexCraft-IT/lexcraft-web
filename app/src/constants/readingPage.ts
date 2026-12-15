/**
 * Where «A margine» stands beside a source's text (R4, G-811): from 1100 px of window; below it the voices go under
 * the text, closed (G-740). The same number as Tailwind's `beside:` (`--breakpoint-beside` in `index.css`), for what a
 * class cannot say — whether the column is there to be closed and opened; `theme.test.ts` keeps the two equal.
 */
export const MARGIN_BESIDE_REM = 68.75;
export const MARGIN_BESIDE_QUERY = `(min-width: ${MARGIN_BESIDE_REM}rem)`;
