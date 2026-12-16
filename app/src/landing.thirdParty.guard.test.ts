import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The landing (lexcraft.it) loads nothing from a third party (T196). The privacy notice says the site keeps only the
 * reader's choice of theme, in the browser: a script, a font, a style sheet or a picture from another server would
 * hand that server the visitor's address, and the notice would no longer be true. Links to other sites (the app,
 * GitHub, LinkedIn) are not loads: they stay.
 *
 * Read: every page, script and style sheet that is published, which is all of `landing/` but what
 * `landing/deploy-exclude.txt` keeps off the host (the laboratories' own pages, the developers' Node tools). The copy
 * to the host follows the same file (`rsync --exclude-from`), so what this guard reads is what the host serves.
 */
const LANDING = resolve(process.cwd(), '../landing');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** One rsync pattern of the list, as a test on a path relative to `landing/`. */
export function rsyncPattern(pattern: string): (path: string) => boolean {
  const folder = pattern.endsWith('/');
  const body = folder ? pattern.slice(0, -1) : pattern;
  const source = body
    .split(/(\*\*|\*|\?)/)
    .map((part) => (part === '**' ? '.*' : part === '*' ? '[^/]*' : part === '?' ? '[^/]' : part.replace(/[.+^${}()|[\]\\]/g, '\\$&')))
    .join('');
  // A pattern with no slash matches a name at any depth; one with a slash is read from the root.
  const anchored = body.includes('/') ? `^${source}` : `(?:^|/)${source}`;
  const regex = new RegExp(folder ? `${anchored}/` : `${anchored}$`);
  return (path) => regex.test(path);
}

const EXCLUDED = readFileSync(join(LANDING, 'deploy-exclude.txt'), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));
const all = walk(LANDING).map((path) => relative(LANDING, path));
const excluded = (path: string) => EXCLUDED.some((pattern) => rsyncPattern(pattern)(path));
const files = all.filter((path) => !excluded(path) && /\.(html|m?js|css)$/.test(path)).map((path) => join(LANDING, path));

/** A load from another server: an absolute or protocol-relative address where the browser fetches, not where it links. */
const REMOTE = String.raw`(?:https?:)?\/\/`;
const LOADS: [string, RegExp][] = [
  ['a script, picture or frame', new RegExp(String.raw`<(?:script|img|iframe|source|video|audio|embed|track|input)\b[^>]*\b(?:src|srcset)\s*=\s*["']?${REMOTE}`, 'i')],
  ['a style sheet, font or icon', new RegExp(String.raw`<link\b(?=[^>]*\brel\s*=\s*["']?(?:stylesheet|preload|modulepreload|preconnect|dns-prefetch|prefetch|icon|apple-touch-icon|manifest))[^>]*\bhref\s*=\s*["']?${REMOTE}`, 'i')],
  ['a CSS url()', new RegExp(String.raw`url\(\s*["']?${REMOTE}`, 'i')],
  ['a CSS @import', new RegExp(String.raw`@import\s+(?:url\()?\s*["']?${REMOTE}`, 'i')],
  ['a module import', new RegExp(String.raw`\bimport\s*(?:\(\s*|[\w*{}\s,]+\s+from\s*)["'\`]${REMOTE}`, 'i')],
  ['a fetch or a worker', new RegExp(String.raw`\b(?:fetch|Worker|SharedWorker|importScripts|EventSource|WebSocket)\s*\(\s*["'\`](?:https?:|wss?:)?\/\/`, 'i')],
  ['an SVG <use> or <image> from elsewhere', new RegExp(String.raw`<(?:use|image)\b[^>]*\bhref\s*=\s*["']?${REMOTE}`, 'i')],
];

/** Comments say what they like: an address in one loads nothing. */
const withoutComments = (source: string) =>
  source.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'`\\])\/\/[^\n]*/g, '$1');

describe('the landing loads nothing from a third party (T196, the privacy notice)', () => {
  it('reads the published pages and their scripts and styles, and every line of the list still names a file', () => {
    expect(files.some((path) => path.endsWith('index.html'))).toBe(true);
    expect(files.some((path) => path.includes('/assets/components/'))).toBe(true);
    expect(EXCLUDED.filter((pattern) => !all.some(rsyncPattern(pattern)))).toEqual([]);
  });

  it('reads the list as rsync does', () => {
    expect(rsyncPattern('assets/ui/*.html')('assets/ui/index.html')).toBe(true);
    expect(rsyncPattern('assets/ui/*.html')('assets/ui/chat/fragment.html')).toBe(false);
    expect(rsyncPattern('assets/ui/_lab/')('assets/ui/_lab/loops.html')).toBe(true);
    expect(rsyncPattern('assets/**.mjs')('assets/components/fx-map/bake.mjs')).toBe(true);
    expect(rsyncPattern('assets/moments/*/demo-*.html')('assets/moments/picture-develops/demo-film.html')).toBe(true);
    expect(rsyncPattern('deploy-exclude.txt')('deploy-exclude.txt')).toBe(true);
  });

  it('has no script, font, style sheet, picture or request from another server', () => {
    const found: string[] = [];
    for (const path of files) {
      const source = withoutComments(readFileSync(path, 'utf8'));
      for (const [what, pattern] of LOADS) {
        const match = pattern.exec(source);
        if (match) found.push(`${relative(LANDING, path)}: ${what} — ${match[0].slice(0, 120)}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('would catch one', () => {
    const page = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=X"><script src="//cdn.example/x.js"></script>';
    expect(LOADS.filter(([, pattern]) => pattern.test(page)).map(([what]) => what)).toEqual([
      'a script, picture or frame',
      'a style sheet, font or icon',
    ]);
    expect(LOADS.some(([, pattern]) => pattern.test('<a href="https://github.com/LexCraft-IT">GitHub</a>'))).toBe(false);
  });
});
