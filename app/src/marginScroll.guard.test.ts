import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// «A margine» stays pinned beside the text, beside the article and beside the decision: a mark's notes and glosses go to
// it because it is in sight. Its own scroll drew a bar along the voices (Guglielmo on 1.83.0, «non mi piace questa barra
// di scroll»): the scroll stays, keyboard and wheel alike, and draws no bar; a fade at its foot says there is more.
const src = __dirname;

describe('«A margine» scrolls on its own with no bar', () => {
  it('beside the article', () => {
    const source = readFileSync(join(src, 'components/features/search/ArticleTabContent.tsx'), 'utf8');
    const aside = source.slice(source.indexOf('aria-label="A margine dell’articolo"'), source.indexOf('<MarginVoice'));
    const beside = aside.match(/marginBeside && '([^']*)'/)?.[1] ?? '';
    expect(beside).toMatch(/\boverflow-y-auto\b/);
    expect(beside).toContain('[scrollbar-width:none]');
    expect(beside).toContain('scroll-pb-12'); // a control brought into view stops above the fade
    expect(beside).toContain('[&::-webkit-scrollbar]:hidden');
    expect(beside).toContain('data-[more-below]:[mask-image:');
    expect(source).toMatch(/ref=\{setMarginColumn\}/);
    expect(source).toMatch(/useMoreBelow\(marginColumn\)/);
  });

  it('beside the decision', () => {
    const css = readFileSync(join(src, 'spike/scrivania.css'), 'utf8');
    const panel = '[data-spike-decreader] > [data-spike-decpanel]';
    const rule = (selector: string) => {
      const at = css.indexOf(`${selector} {`);
      return at === -1 ? '' : css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
    };
    expect(rule(`html[data-variante="b"] ${panel}`)).toMatch(/overflow-y:\s*auto/);
    expect(rule(`html[data-variante="b"] ${panel}`)).toMatch(/scrollbar-width:\s*none/);
    expect(rule(`html[data-variante="b"] ${panel}`)).toMatch(/scroll-padding-bottom:\s*3rem/);
    expect(rule(`html[data-variante="b"] ${panel}::-webkit-scrollbar`)).toMatch(/display:\s*none/);
    expect(rule(`html[data-variante="b"] ${panel}[data-more-below]`)).toMatch(/mask-image:/);
    // No other rule gives the panel a bar back.
    expect(css).not.toMatch(/decpanel\][^{]*\{[^}]*scrollbar-(color|width:\s*(thin|auto))/);
  });
});
