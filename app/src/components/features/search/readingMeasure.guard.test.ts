import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// «A margine» closed: the text takes the room it left, to the wide measure (`--container-reading-wide`, 46rem, about 95
// characters; T213), the column with it; the measure is 35rem again when the margin opens (Guglielmo, 17/12 and
// 21/12). jsdom lays nothing out: the stylesheet is read.
const css = readFileSync(join(__dirname, '..', '..', '..', 'index.css'), 'utf8');

describe('the reading measure with «A margine» closed', () => {
  it('is the wide measure for an article\'s page and a window, the column at the same measure', () => {
    expect(css).toMatch(/--container-reading: 35rem;/);
    expect(css).toMatch(/--container-reading-wide: 46rem;/);
    expect(css).toMatch(/\[data-reading-page\]\[data-margin-closed\] \{\s*--container-reading: var\(--container-reading-wide\);/);
    expect(css).toMatch(/\[data-window-id\] \[data-reading-page\]\[data-margin-closed\] > \[data-reading-column\] \{\s*max-width: calc\(var\(--container-reading\) \+ 2rem\);/);
    expect(css).toMatch(/\[data-reading-page\]\[data-margin-closed\] > \[data-reading-column\] \{\s*max-width: var\(--container-reading\);/);
  });

  it('is the wide measure for a decision only where its margin stood beside the text (its container of 61rem and more)', () => {
    const scrivania = readFileSync(join(__dirname, '..', '..', '..', 'spike', 'scrivania.css'), 'utf8');
    const wide = scrivania.slice(scrivania.indexOf('@container spike-decision (min-width: 61rem)'));
    expect(scrivania.indexOf('@container spike-decision (min-width: 61rem)')).toBeGreaterThan(-1);
    expect(wide).toMatch(/\[data-spike-decreader\]\[data-margin-closed\] \{\s*--container-reading: var\(--container-reading-wide\);/);
    expect(css).not.toMatch(/\[data-spike-decreader\]\[data-margin-closed\][^{]*\{\s*--container-reading/);
  });

  // T213: the bar is the reader's head, the whole reader wide (its switch never alone on a second line); the rest of the
  // column at the measure, so `AnnotationMargin` (52rem) never sets the cards beside the text.
  it('lets a decision\'s bar span the reader with the margin closed, the rest of the column at the measure', () => {
    const scrivania = readFileSync(join(__dirname, '..', '..', '..', 'spike', 'scrivania.css'), 'utf8');
    const wide = scrivania.slice(scrivania.indexOf('@container spike-decision (min-width: 61rem)'));
    expect(wide).toMatch(/\[data-spike-decreader\]\[data-margin-closed\] \{\s*--container-reading: var\(--container-reading-wide\);\s*grid-template-columns: minmax\(0, 1fr\);/);
    expect(wide).toMatch(/\[data-spike-decreader\]\[data-margin-closed\] > \[data-spike-dectext\] > :not\(\[data-spike-toolbar\]\) \{\s*max-width: calc\(var\(--container-reading\) \+ 2rem\);/);
  });
});
