import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// «A margine» closed: the text takes the room it left, to at most 40rem (about 78 characters), the column with it; the
// measure is 35rem again when the margin opens (Guglielmo, 17/12). jsdom lays nothing out: the stylesheet is read.
const css = readFileSync(join(__dirname, '..', '..', '..', 'index.css'), 'utf8');

describe('the reading measure with «A margine» closed', () => {
  it('is 40rem for an article\'s page, a window and a decision, the column at the same measure', () => {
    expect(css).toMatch(/--container-reading: 35rem;/);
    expect(css).toMatch(/\[data-reading-page\]\[data-margin-closed\],\s*\[data-spike-decreader\]\[data-margin-closed\] \{\s*--container-reading: 40rem;/);
    expect(css).toMatch(/\[data-reading-page\]\[data-margin-closed\] > \[data-reading-column\] \{\s*max-width: var\(--container-reading\);/);
  });
});
