import { describe, expect, it } from 'vitest';
import { pdfTextWidth } from './pdfTextWidth';

describe('pdfTextWidth', () => {
  it('measures with the fonts\' own widths', () => {
    // Adobe's AFM: A 667, r 333, t 278, the full stop 278 in Helvetica; 722, 333, 278, 250 in Times-Roman.
    expect(pdfTextWidth('Art.', 'helvetica', 10)).toBeCloseTo(15.56);
    expect(pdfTextWidth('Art.', 'times', 10)).toBeCloseTo(15.83);
  });

  it('knows the letters Italian legal texts use, and gives an unknown one a digit\'s width', () => {
    expect(pdfTextWidth('à', 'helvetica', 1000)).toBe(pdfTextWidth('a', 'helvetica', 1000));
    expect(pdfTextWidth('«§°»', 'helvetica', 1000)).toBe(556 + 556 + 400 + 556);
    expect(pdfTextWidth('α', 'times', 1000)).toBe(500);
  });
});
