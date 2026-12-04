import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArticleStructure } from '../utils/articleStructure';

// A rule of the stylesheet cannot be run in jsdom (the files are not loaded), so what is checked is the rule as written.
const css = readFileSync(resolve(process.cwd(), 'src/spike/banco.css'), 'utf8');
// The Costituzione's art. 1 as Normattiva serves it: «Art. 1», no rubric (the fixture of art. 3 has the same form).
const COSTITUZIONE_ART_1 = "Art. 1\n\nL'Italia è una Repubblica democratica, fondata sul lavoro. La sovranità appartiene al popolo, che la esercita nelle forme e nei limiti della Costituzione.";

describe('«Art. N» is not drawn twice over the text (the stepper has the number)', () => {
  it('a Costituzione article has a heading and no rubric: the case the rule must cover', () => {
    const kinds = parseArticleStructure(COSTITUZIONE_ART_1).blocks.map((b) => b.kind);
    expect(kinds).toContain('heading');
    expect(kinds).not.toContain('rubrica');
  });

  it('the heading is hidden in the reading table with a rubrica or without it', () => {
    const rule = /section\.practice-act \.vlx-art \.vlx-heading\s*\{\s*display:\s*none;/;
    expect(css).toMatch(rule);
    // The old rule kept the heading as the title of an article with no rubrica: the Costituzione's «Art. 1» twice.
    expect(css).not.toMatch(/:not\(:has\(\.vlx-rubrica\)\)\s*\.vlx-heading/);
  });
});
