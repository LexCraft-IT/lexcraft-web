import { WIDE_WINDOW_WIDTH } from '../practice/besideLayout';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The rules inside `@container spike-decision (min-width: 61rem)` alone: from its brace to the one that closes it. */
function decisionWideBlock(scrivania: string): string {
  const start = scrivania.indexOf('@container spike-decision (min-width: 61rem)');
  expect(start).toBeGreaterThan(-1);
  let depth = 0;
  for (let i = scrivania.indexOf('{', start); i < scrivania.length; i++) {
    if (scrivania[i] === '{') depth++;
    else if (scrivania[i] === '}' && --depth === 0) return scrivania.slice(start, i + 1);
  }
  throw new Error('the 61rem block is not closed');
}

// «A margine» closed: the text takes the room it left, to the wide measure (`--container-reading-wide`, 46rem, about 95
// characters; T213), the column with it; when the margin opens the measure is the room left beside it, from 35rem up to
// the wide measure (Guglielmo, 17/12; Alfred, 21/12). jsdom lays nothing out: the stylesheet is read.
const css = readFileSync(join(__dirname, '..', '..', '..', 'index.css'), 'utf8');

describe('the reading measure with «A margine» closed', () => {
  it('is the wide measure for an article\'s page and a window, the column at the same measure', () => {
    expect(css).toMatch(/--container-reading: 35rem;/);
    expect(css).toMatch(/--container-reading-wide: 46rem;/);
    expect(css).toMatch(/\[data-reading-page\]\[data-margin-closed\] \{\s*--container-reading: var\(--container-reading-wide\);/);
    expect(css).toMatch(/\[data-window-id\] \[data-reading-page\]\[data-margin-closed\] > \[data-reading-column\] \{\s*max-width: calc\(var\(--container-reading\) \+ 2rem\);/);
    expect(css).toMatch(/\[data-reading-page\]\[data-margin-closed\] > \[data-reading-column\] \{\s*max-width: var\(--container-reading\);/);
  });

  // «Apri accanto» (G-841): the window's own arithmetic follows the measure, 736 px of text.
  it('is the wide measure in a window beside the shared panel, and the window\'s width is counted from it', () => {
    expect(css).toMatch(/\[data-window-id\] \[data-reading-page\]\[data-margin-panel\] \{\s*--container-reading: var\(--container-reading-wide\);/);
    expect(WIDE_WINDOW_WIDTH).toBe(46 * 16 + 2 + 24 + 2 * 32 + 60);
  });

  it('is the wide measure for a decision only where its margin stood beside the text (its container of 61rem and more)', () => {
    const scrivania = readFileSync(join(__dirname, '..', '..', '..', 'spike', 'scrivania.css'), 'utf8');
    const wide = decisionWideBlock(scrivania);
    expect(wide).toMatch(/\[data-spike-decreader\]\[data-margin-closed\] \{\s*--container-reading: var\(--container-reading-wide\);/);
    expect(css).not.toMatch(/\[data-spike-decreader\]\[data-margin-closed\][^{]*\{\s*--container-reading/);
  });

  // T213: the bar is the reader's head, the whole reader wide (its switch never alone on a second line); the rest of the
  // column at the measure, so `AnnotationMargin` (52rem) never sets the cards beside the text.
  it('lets a decision\'s bar span the reader with the margin closed, the rest of the column at the measure', () => {
    const scrivania = readFileSync(join(__dirname, '..', '..', '..', 'spike', 'scrivania.css'), 'utf8');
    const wide = decisionWideBlock(scrivania);
    expect(wide).toMatch(/\[data-spike-decreader\]\[data-margin-closed\] \{\s*--container-reading: var\(--container-reading-wide\);\s*grid-template-columns: minmax\(0, 1fr\);/);
    expect(wide).toMatch(/\[data-spike-decreader\]\[data-margin-closed\] > \[data-spike-dectext\] > :not\(\[data-spike-toolbar\]\) \{\s*max-width: calc\(var\(--container-reading\) \+ 2rem\);/);
  });

  // T213 (Alfred, 21/12): with «A margine» open beside the text, the text grows into the room up to the margin, to the
  // wide measure, never under 35rem; the measure is a length resolved on the column (`@property`), not where the text
  // reads it inside `.vlx-frame`'s container.
  it('grows the text up to the margin when it stands beside it, article and decision alike', () => {
    expect(css).toMatch(/@property --container-reading \{\s*syntax: '<length>';\s*inherits: true;\s*initial-value: 560px;/);
    expect(css).toMatch(/\[data-reading-page\]\[data-margin-beside\] \{\s*container: reading-page \/ inline-size;/);
    expect(css).toMatch(/\[data-reading-page\]\[data-margin-beside\] > \[data-reading-column\] \{\s*--container-reading: max\(35rem, min\(var\(--container-reading-wide\), 100cqi - 17rem - 2\.75rem\)\);/);
    const article = readFileSync(join(__dirname, 'ArticleTabContent.tsx'), 'utf8');
    expect(article).toContain("data-margin-beside={marginBeside && !panelClosed ? '' : undefined}");
    expect(article).toContain("'grid grid-cols-[minmax(0,var(--container-reading-wide))_minmax(17rem,1fr)] items-start gap-x-11'");
    const scrivania = readFileSync(join(__dirname, '..', '..', '..', 'spike', 'scrivania.css'), 'utf8');
    // G-841: past the wide measure the margin takes the room left, so a decision's card has no width of its own
    expect(scrivania).toMatch(/\[data-spike-decision\]\[data-card-in-panel\] \{\s*container: spike-decision \/ inline-size;\s*max-width: none;/);
    const wide = decisionWideBlock(scrivania);
    expect(wide).toMatch(/\[data-spike-decreader\] \{[^}]*container: spike-decreader \/ inline-size;[^}]*grid-template-columns: minmax\(0, calc\(var\(--container-reading-wide\) \+ 2rem\)\) minmax\(17\.5rem, 1fr\);/);
    // one line where the bar's content fits; else the tools wrap as one, the switch never alone on a line
    expect(scrivania).toMatch(/@media \(min-width: 48rem\) \{\s*@container spike-decision \(min-width: 36rem\) \{[^{}]*\[data-spike-toolbar="decision"\] > \[data-decision-tools\] \{\s*display: flex;\s*flex: none;/);
    expect(scrivania).not.toMatch(/\[data-decision-parts\] \{\s*flex-basis/);
    expect(wide).toMatch(/\[data-spike-decreader\]:not\(\[data-margin-closed\]\) > \[data-spike-dectext\] \{[^}]*--container-reading: max\(35rem, min\(var\(--container-reading-wide\), 100cqi - 17\.5rem - 1\.5rem - 2rem\)\);/);
  });
});

// «Larghezza del testo» (Guglielmo, 22/12): full by default, the measures only with «Contenuta».
describe('the reading measure with «Larghezza del testo»', () => {
  it('has no cap from `md` unless the reader chose «Contenuta», both tokens at once', () => {
    expect(css).toMatch(/@media \(min-width: 48rem\) \{\s*html:not\(\[data-text-width='contained'\]\) \{\s*--container-reading: 300rem;\s*--container-reading-wide: 300rem;/);
    // wider than any frame, or a very wide window would be capped again
    expect(Number(css.match(/--container-frame-full: (\d+)rem/)?.[1])).toBeLessThan(300);
  });

  it('gives a source\'s own page the full frame with «Piena» only', () => {
    const layout = readFileSync(join(__dirname, '..', '..', 'layout', 'Layout.tsx'), 'utf8');
    expect(layout).toContain("settings.textWidth === 'full' && SOURCE_PAGE_FRAME");
  });

  it('moves a block\'s sign out of the text only where the text has a measure, or it would leave its box', () => {
    expect(css).toMatch(/:is\(html\[data-text-width='contained'\], \[data-study-text\]\) \.vlx-art \.vlx-sign \{\s*position: absolute;/);
  });
});
