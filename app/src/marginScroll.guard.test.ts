import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// «A margine» scrolls with the page, beside the article and beside the decision: a column with a scroll of its own drew
// a bar along the voices (Guglielmo on 1.83.0, «non mi piace questa barra di scroll»). This refuses the margin's own
// scroll and its pinning again, in the two places that drew them.
const src = __dirname;

function ruleBodies(css: string, selector: string): string[] {
  const bodies: string[] = [];
  let at = css.indexOf(selector);
  while (at !== -1) {
    const open = css.indexOf('{', at);
    const close = css.indexOf('}', open);
    // Only a rule whose selector ends here, not one that goes on to a descendant of the panel.
    if (css.slice(at + selector.length, open).trim() === '') bodies.push(css.slice(open + 1, close));
    at = css.indexOf(selector, at + selector.length);
  }
  return bodies;
}

describe('«A margine» has no scroll of its own', () => {
  it('beside the article', () => {
    const source = readFileSync(join(src, 'components/features/search/ArticleTabContent.tsx'), 'utf8');
    const aside = source.slice(source.indexOf('aria-label="A margine dell’articolo"'), source.indexOf('<MarginVoice'));
    expect(aside).toContain('marginBeside &&');
    expect(aside).not.toMatch(/\b(sticky|overflow-y-auto|overflow-auto|max-h-)/);
  });

  it('beside the decision', () => {
    const css = readFileSync(join(src, 'spike/scrivania.css'), 'utf8');
    const bodies = ruleBodies(css, '[data-spike-decreader] > [data-spike-decpanel]');
    expect(bodies.length).toBeGreaterThan(0);
    for (const body of bodies) expect(body).not.toMatch(/position:\s*sticky|overflow(-y)?:\s*(auto|scroll)|max-height|scrollbar-/);
  });
});
