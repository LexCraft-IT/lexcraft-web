import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// A row of case law reads its list's width, not the window's (Guglielmo, 17/12: in the narrow «A margine» the name ran
// on three lines over «menzionato nel testo» and the passage went a word a line). jsdom has no container queries: the
// stylesheet is read.
const css = readFileSync(join(__dirname, '..', '..', '..', '..', 'index.css'), 'utf8');

describe('a row of case law in a narrow list', () => {
  it('its list is a container, and under 32rem the row is one column, «Al dossier» on the day\'s line, in the grid', () => {
    expect(css).toMatch(/:where\(ul, ol\):has\(> \[data-spike-caserow\][^{]*\{\s*container: caselaw-list \/ inline-size;/);
    const at = css.indexOf('@container caselaw-list (max-width: 32rem)');
    expect(at).toBeGreaterThan(-1);
    const narrow = css.slice(at);
    expect(narrow).toMatch(/\[data-spike-caserow\][^{]*\{\s*grid-template-columns: minmax\(0, 1fr\) auto;/);
    // the day and the button share the first line; the name and the passage take the whole width under them
    expect(narrow).toMatch(/> time \{\s*grid-column: 1;\s*grid-row: 1;/);
    expect(narrow).toMatch(/> :last-child:is\(button\) \{\s*grid-column: 2;\s*grid-row: 1;/);
    expect(narrow).toMatch(/:has\(> time\) > div \{\s*grid-column: 1 \/ -1;/);
  });
});
