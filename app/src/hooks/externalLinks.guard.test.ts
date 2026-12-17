import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// In the desktop app a new tab is never asked of the shell (WebKit, Corte EDU 17/12): a link to another site in a new tab
// is turned into the window's own navigation by `useExternalLinksInApp`, which only sees `<a target="_blank">`; a page
// opened from code goes through `openExternal`. Every source, Normattiva, EUR-Lex, HUDOC, the Forum, the credits.
const src = join(__dirname, '..');

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__fixtures__' ? [] : files(path);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

// Left as they are, each with its reason.
const WINDOW_OPEN_ALLOWED: Record<string, string> = {
  'hooks/useExternalLinksInApp.ts': 'openExternal itself: the web\'s way',
  'components/layout/Sidebar.tsx': '«Scarica l\'app», shown on the web only; the sidebar is another session\'s work (17/12)',
};

describe('pages of other sites open in the system browser in the desktop app', () => {
  const sources = files(src).map((path) => ({ path: relative(src, path), text: readFileSync(path, 'utf8') }));

  it('opens a page from code only through openExternal', () => {
    const offenders = sources
      .filter(({ path, text }) => /window\.open\(/.test(text) && !(path in WINDOW_OPEN_ALLOWED))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  it('puts target="_blank" only on links, which the app\'s handler sees', () => {
    const offenders: string[] = [];
    for (const { path, text } of sources) {
      for (const match of text.matchAll(/target=["{]['"]?_blank/g)) {
        const tagStart = text.lastIndexOf('<', match.index);
        const tag = text.slice(tagStart, tagStart + 40);
        if (!/^<(a|Link|ExternalLink)\b/.test(tag)) offenders.push(`${path}: ${tag.split('\n')[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
