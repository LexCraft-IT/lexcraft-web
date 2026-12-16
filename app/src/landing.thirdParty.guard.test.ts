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
const files = all.filter((path) => !excluded(path) && /\.(html|m?js|css|svg)$/.test(path)).map((path) => join(LANDING, path));

/** A load from another server: an absolute or protocol-relative address where the browser fetches, not where it links. */
const REMOTE = String.raw`(?:https?:)?\/\/`;
/** An attribute that loads, not one that only names (`data-src` is a page's own data, not a load). */
const ATTR = String.raw`(?<![-\w])`;
const LOADS: [string, RegExp][] = [
  ['a script, picture or frame', new RegExp(String.raw`<(?:script|img|iframe|source|video|audio|embed|track|input|object)\b[^>]*${ATTR}(?:src|data|poster)\s*=\s*["']?${REMOTE}`, 'i')],
  ['a srcset candidate', new RegExp(String.raw`${ATTR}(?:srcset|imagesrcset)\s*=\s*["'][^"']*${REMOTE}`, 'i')],
  ['a style sheet, font or icon', new RegExp(String.raw`<link\b(?=[^>]*\brel\s*=\s*["']?[^"'>]*\b(?:stylesheet|preload|modulepreload|preconnect|dns-prefetch|prefetch|icon|apple-touch-icon|manifest))[^>]*\bhref\s*=\s*["']?${REMOTE}`, 'i')],
  ['a base that makes every path remote', new RegExp(String.raw`<base\b[^>]*\bhref\s*=\s*["']?${REMOTE}`, 'i')],
  ['a CSS url() or image-set()', new RegExp(String.raw`(?:url|image-set)\(\s*["']?${REMOTE}`, 'i')],
  ['a CSS @import', new RegExp(String.raw`@import\s+(?:url\()?\s*["']?${REMOTE}`, 'i')],
  ['a module import or an import map', new RegExp(String.raw`(?:\bimport\s*(?:\(\s*|[\w*{}\s,]+\s+from\s*)["'\`]|"imports"\s*:\s*\{[^}]*["'])${REMOTE}`, 'i')],
  ['a request', new RegExp(String.raw`(?:\b(?:fetch|Worker|SharedWorker|importScripts|EventSource|WebSocket|sendBeacon)\s*\(\s*["'\`]|\.open\s*\(\s*["'\`][A-Z]+["'\`]\s*,\s*["'\`])(?:https?:|wss?:)?\/\/`, 'i')],
  ['a load set from a script', new RegExp(String.raw`(?:\.(?:src|srcset|data|poster)\s*=\s*|setAttribute\(\s*["'](?:src|srcset|data|poster)["']\s*,\s*)["'\`]${REMOTE}`, 'i')],
  ['an SVG <use> or <image> from elsewhere', new RegExp(String.raw`<(?:use|image)\b[^>]*\b(?:xlink:)?href\s*=\s*["']?${REMOTE}`, 'i')],
  ['a ping on a link', new RegExp(String.raw`<a\b[^>]*\bping\s*=\s*["']?${REMOTE}`, 'i')],
];

/** The text between `open` and `close` taken out, each pair once, by scanning: no pattern to sanitize. */
function cut(text: string, open: string, close: string): string {
  let out = '';
  let at = 0;
  for (let start = text.indexOf(open); start !== -1; start = text.indexOf(open, at)) {
    const end = text.indexOf(close, start + open.length);
    out += text.slice(at, start);
    at = end === -1 ? text.length : end + close.length;
  }
  return out + text.slice(at);
}

/** Comments say what they like: an address in one loads nothing. */
function withoutComments(source: string): string {
  return (
    cut(cut(source, '<!--', '-->'), '/*', '*/')
      // A line comment starts a line or follows a space, `;`, `{` or `}`: a `//` after `(`, `=` or a quote is an address.
      .replace(/(^|[\s;{}])(?<!\(\s*)\/\/[^\n]*/gm, '$1')
  );
}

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

  it('would catch one, in every form a page or a script loads it', () => {
    const caught = (source: string) => LOADS.some(([, pattern]) => pattern.test(withoutComments(source)));
    for (const load of [
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=X">',
      '<link rel="preload" as="font" href="https://cdn.example/f.woff2">',
      '<script src="//cdn.example/x.js"></script>',
      '<script src=//cdn.example/x.js></script>',
      '<img srcset="a.png 1x, https://cdn.example/b.png 2x">',
      '<object data="https://cdn.example/x.svg"></object>',
      '<video poster="https://cdn.example/p.jpg"></video>',
      '<base href="https://cdn.example/">',
      '@font-face { font-family: X; src: url(//fonts.gstatic.com/x.woff2); }',
      '.b { background: url( //cdn.example/b.png); }',
      '.a { background: image-set("https://cdn.example/a.png" 1x); }',
      '<div style="background:url(https://cdn.example/a.png)"></div>',
      "new Image().src = 'https://track.example/p.gif';",
      "const s = document.createElement('script'); s.src = '//cdn.example/a.js';",
      "el.setAttribute('src', 'https://cdn.example/a.js');",
      "navigator.sendBeacon('https://track.example/b', data);",
      "xhr.open('GET', 'https://api.example/x');",
      '<script type="importmap">{ "imports": { "x": "https://cdn.example/x.js" } }</script>',
      '<svg><use xlink:href="https://cdn.example/s.svg#i"/></svg>',
    ]) {
      expect(caught(load), load).toBe(true);
    }
    for (const link of [
      '<a href="https://github.com/LexCraft-IT">GitHub</a>',
      '<meta property="og:image" content="https://lexcraft.it/share.jpg">',
      '<img data-src="https://cdn.example/a.png" src="img/a.png">',
      '// a note that names https://example.org/ in a script',
      'location.href = "https://app.lexcraft.it/";',
      "window.open('https://github.com/LexCraft-IT', '_blank');",
    ]) {
      expect(caught(link), link).toBe(false);
    }
  });
});
